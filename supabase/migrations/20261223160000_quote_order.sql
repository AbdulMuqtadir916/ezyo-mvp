-- Issue #18: what a cart costs, and whether it can be ordered. The browser only sends what
-- was picked. Every price comes from the catalogue, every rule from the shop's settings.

-- cart: [{"product_id": "...", "size_id": "..." or null, "amount": 2}], one row back for each.
-- amount is a count, or a weight for a product sold by weight.
-- problem says why a line cannot be ordered, and it then has no line_total:
--   gone          the product or size was removed or hidden. Then there is no name either.
--   out_of_stock
--   amount        not a whole count from 1 to 99, or a weight off the steps or out of range
create function private.price_lines(shop_id uuid, cart jsonb)
returns table (
  place bigint, product_id uuid, size_id uuid, amount numeric, name text, unit text,
  min_qty numeric, max_qty numeric, step numeric,
  unit_price integer, line_total bigint, problem text
)
language sql
stable
set search_path = ''
as $$
  select c.place, c.product_id, c.size_id, c.amount,
    case when found.ok then n.name || coalesce(', ' || v.label, '') end,
    case when found.ok then d.unit end,
    w.min_qty, w.max_qty, w.step,
    case when found.ok then p.price end,
    case when x.problem is null then round(p.price * c.amount)::bigint end,
    x.problem
  from rows from (
    jsonb_to_recordset(price_lines.cart) as (product_id uuid, size_id uuid, amount numeric)
  ) with ordinality as c (product_id, size_id, amount, place)
  left join public.catalog_node n
    on n.id = c.product_id and n.shop_id = price_lines.shop_id and private.is_node_visible(n.id)
  left join public.product_details d on d.node_id = n.id
  left join public.size_variant v
    on v.id = c.size_id and v.product_node_id = d.node_id and d.variant_mode = 'size'
  left join public.weight_config w on w.product_node_id = d.node_id and d.variant_mode = 'weight'
  cross join lateral (
    select case d.variant_mode
      when 'size' then v.selling_price
      when 'weight' then w.price_per_unit
      else d.selling_price
    end as price
  ) p
  -- A size that is sent for a product without sizes was picked before the shop changed it.
  cross join lateral (
    select p.price is not null and (c.size_id is null or v.id is not null) as ok
  ) found
  cross join lateral (
    select case
      when not found.ok then 'gone'
      when not d.in_stock or not coalesce(v.in_stock, true) or not coalesce(w.in_stock, true)
        then 'out_of_stock'
      when c.amount is null then 'amount'
      when w.step is not null then
        case when c.amount not between w.min_qty and w.max_qty
          or mod(c.amount - w.min_qty, w.step) <> 0 then 'amount' end
      when c.amount not between 1 and 99 or c.amount <> trunc(c.amount) then 'amount'
    end as problem
  ) x;
$$;

-- blocked_by is the first reason why this cannot be ordered, or null:
--   address   the shop does not deliver there, or is not on Ezyo at the moment
--   closed
--   items     the cart is empty, or a line has a problem
--   minimum   below the minimum order value
-- Security definer, because customers cannot read subscriptions.
create function public.quote_order(shop_id uuid, address_id uuid, cart jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  shop public.shop;
  place public.customer_address;
  is_open boolean;
  lines jsonb;
  problems boolean;
  items_total bigint;
  fee integer;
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

  -- No row means that it does not deliver there, or that the subscription ran out.
  select n.is_open into is_open from public.nearby_shops(place.lat, place.lng) n
    where n.id = shop.id;

  select
    coalesce(jsonb_agg(to_jsonb(l) - 'place' order by l.place), '[]'),
    coalesce(bool_or(l.problem is not null), true),
    coalesce(sum(l.line_total), 0)
  into lines, problems, items_total
  from private.price_lines(shop.id, quote_order.cart) l;

  fee := case when items_total >= shop.free_delivery_above then 0 else shop.delivery_fee end;

  return jsonb_build_object(
    'shop_name', shop.name,
    'lines', lines,
    'items_total', items_total,
    'delivery_fee', fee,
    'grand_total', items_total + fee,
    'min_order_value', shop.min_order_value,
    'free_delivery_above', shop.free_delivery_above,
    'accepted_payment_methods', shop.accepted_payment_methods,
    'upi_id', shop.upi_id,
    'upi_qr_url', shop.upi_qr_url,
    'blocked_by', case
      when is_open is null then 'address'
      when not is_open then 'closed'
      when problems then 'items'
      when items_total < shop.min_order_value then 'minimum'
    end
  );
end $$;
revoke all on function public.quote_order(uuid, uuid, jsonb) from public, anon;
grant execute on function public.quote_order(uuid, uuid, jsonb) to authenticated, service_role;
