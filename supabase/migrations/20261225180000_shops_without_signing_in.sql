-- Issue #79: shops, their products and the price of a cart, without signing in.
--
-- Someone who is not signed in uses the database role "anon". Until now it could read and
-- call nothing. What it may do now is all in this file: read what the shops on Ezyo sell,
-- and call the four functions that are granted at the end.

-- What the shops sell -----------------------------------------------------------

-- With a paid subscription (3 days of grace, ADR-013), as in private.is_shop_live. As a set,
-- so that a query works it out once and not for every product.
create function private.paid_shops()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.shop_id from public.subscription s
  where s.paid_until + 3 >= (now() at time zone 'Asia/Kolkata')::date;
$$;

grant select
  on public.catalog_node, public.product_details, public.size_variant, public.weight_config
  to anon;

-- People who are signed in also read what a shop sold whose subscription ran out, because
-- it can be in their past orders.
create policy "Without signing in, read what is not hidden in paid shops"
  on public.catalog_node for select to anon
  using (shop_id in (select private.paid_shops()) and private.is_node_visible(id));

-- These follow the product, so the same rule fits.
alter policy "Read the details of products you can see"
  on public.product_details to anon, authenticated;
alter policy "Read the sizes of products you can see"
  on public.size_variant to anon, authenticated;
alter policy "Read the weights of products you can see"
  on public.weight_config to anon, authenticated;

-- The same answer as before. Security definer, because "private" stays closed for people who
-- are not signed in. In plpgsql, because that keeps its plan: in SQL it was planned again for
-- every item, and a search in ten shops with 500 products each took four times as long.
create or replace function public.is_visible(node public.catalog_node)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return private.is_node_visible(node.id);
end $$;

-- Which shops deliver to a place --------------------------------------------------

-- As before, but it no longer asks for a profile.
create or replace function public.nearby_shops(lat double precision, lng double precision)
returns table (
  id uuid,
  name text,
  category text,
  distance_km double precision,
  is_open boolean,
  min_order_value integer,
  delivery_fee integer,
  free_delivery_above integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.name, c.name, d.km, o.is_open,
    s.min_order_value, s.delivery_fee, s.free_delivery_above
  from public.shop s
  join public.shop_category c on c.id = s.shop_category_id
  cross join lateral (
    select private.distance_km(nearby_shops.lat, nearby_shops.lng, s.lat, s.lng) as km
  ) d
  cross join lateral (select private.is_shop_open(s.opening_hours) as is_open) o
  where d.km <= s.delivery_radius_km
    and private.is_shop_live(s.id)
  order by o.is_open desc, d.km, s.name;
$$;

-- What a cart costs ----------------------------------------------------------------

-- The part of quote_order that only needs a place. blocked_by is explained there.
create function private.quote(
  shop public.shop, lat double precision, lng double precision, cart jsonb
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  is_open boolean;
  lines jsonb;
  problems boolean;
  items_total bigint;
  fee integer;
begin
  -- No row means that it does not deliver there, or that the subscription ran out.
  select n.is_open into is_open from public.nearby_shops(quote.lat, quote.lng) n
    where n.id = shop.id;

  select
    coalesce(jsonb_agg(to_jsonb(l) - 'place' order by l.place), '[]'),
    coalesce(bool_or(l.problem is not null), true),
    coalesce(sum(l.line_total), 0)
  into lines, problems, items_total
  from private.price_lines(shop.id, quote.cart) l;

  fee := case when items_total >= shop.free_delivery_above then 0 else shop.delivery_fee end;

  return jsonb_build_object(
    'shop_name', shop.name,
    'lines', lines,
    'items_total', items_total,
    'delivery_fee', fee,
    'grand_total', items_total + fee,
    'min_order_value', shop.min_order_value,
    'free_delivery_above', shop.free_delivery_above,
    'blocked_by', case
      when is_open is null then 'address'
      when not is_open then 'closed'
      when problems then 'items'
      when items_total < shop.min_order_value then 'minimum'
    end
  );
end $$;

-- The same answers as before.
create or replace function public.quote_order(shop_id uuid, address_id uuid, cart jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  shop public.shop;
  place public.customer_address;
begin
  select * into place from public.customer_address a
    where a.id = quote_order.address_id and a.user_id = private.me();
  if not found then
    raise sqlstate 'PT404' using message = 'This address no longer exists.';
  end if;
  select * into shop from public.shop s where s.id = quote_order.shop_id;
  if not found then
    raise sqlstate 'PT404' using message = 'This shop no longer exists.';
  end if;

  return private.quote(shop, place.lat, place.lng, quote_order.cart) || jsonb_build_object(
    'accepted_payment_methods', shop.accepted_payment_methods,
    'upi_id', shop.upi_id,
    'upi_qr_url', shop.upi_qr_url
  );
end $$;

-- For a place that is not a saved address. How the shop gets paid is not in it: that comes
-- with the order, after signing in. Neither is anything about a shop that is not live.
create function public.quote_cart(
  shop_id uuid, lat double precision, lng double precision, cart jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  shop public.shop;
begin
  select * into shop from public.shop s
    where s.id = quote_cart.shop_id and private.is_shop_live(s.id);
  if not found then
    raise sqlstate 'PT404' using message = 'This shop is not on Ezyo right now.';
  end if;
  return private.quote(shop, quote_cart.lat, quote_cart.lng, quote_cart.cart);
end $$;

revoke all on function public.quote_cart from public;
grant execute on function
  public.nearby_shops, public.quote_cart, public.is_visible, public.child_kind
  to anon, authenticated, service_role;
