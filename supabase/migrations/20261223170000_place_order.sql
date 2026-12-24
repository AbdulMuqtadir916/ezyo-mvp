-- Issue #19: placing an order.

-- A line of the cart can now say how the product was sold when it was picked, as
-- variant_mode. It is "amount" when the shop sells it another way since then.
create or replace function private.price_lines(shop_id uuid, cart jsonb)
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
    jsonb_to_recordset(price_lines.cart) as (product_id uuid, size_id uuid, amount numeric, variant_mode text)
  ) with ordinality as c (product_id, size_id, amount, variant_mode, place)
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
      -- 3 pieces are not 3 kg.
      when c.variant_mode <> d.variant_mode::text then 'amount'
      when w.step is not null then
        case when c.amount not between w.min_qty and w.max_qty
          or mod(c.amount - w.min_qty, w.step) <> 0 then 'amount' end
      when c.amount not between 1 and 99 or c.amount <> trunc(c.amount) then 'amount'
    end as problem
  ) x;
$$;

-- Saves the order, with copies of the names, prices and address, in one transaction. The
-- triggers of issue #5 write the order_event and the activity log.
--
-- Sending the same idempotency_key again gives the first order back, with is_new false,
-- also when the cart is different by then. seen_total is the total the customer saw: it is
-- never used as a price, only to refuse an order that would cost something else.
--
-- A 422 has the reason in "details": one of quote_order's blocked_by, or payment, or total.
create function public.place_order(
  idempotency_key uuid, shop_id uuid, address_id uuid, cart jsonb,
  payment_method public.payment_method, seen_total bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.me();
  earlier public."order";
  quote jsonb;
  new_id uuid;
begin
  if me is null then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;

  select * into earlier from public."order" o
    where o.idempotency_key = place_order.idempotency_key;
  if found then
    return private.earlier_order(earlier, me);
  end if;

  -- The shop cannot delete or change these products until this order is saved, and the
  -- other way round (see private.node_to_change). Then read the prices.
  perform 1 from public.catalog_node n
    where n.shop_id = place_order.shop_id
      and n.id in (
        select (line ->> 'product_id')::uuid from jsonb_array_elements(place_order.cart) line
      )
    order by n.id
    for key share;
  quote := public.quote_order(shop_id, address_id, cart);

  case quote ->> 'blocked_by'
    when 'address' then
      perform private.refuse('address', (quote ->> 'shop_name') || ' can''t deliver to this address right now.');
    when 'closed' then
      perform private.refuse('closed', (quote ->> 'shop_name') || ' is closed now.');
    when 'items' then
      perform private.refuse('items', 'Some items cannot be ordered. Remove them to go on.');
    when 'minimum' then
      perform private.refuse('minimum', 'This is below the minimum order of the shop.');
    else null;
  end case;
  if payment_method is null
    or not (quote -> 'accepted_payment_methods') ? payment_method::text then
    perform private.refuse('payment', 'The shop does not take this way of paying. Choose another one.');
  end if;
  if (quote ->> 'grand_total')::bigint is distinct from seen_total then
    perform private.refuse('total', 'The total has changed. Check it and order again.');
  end if;

  -- A second tap can get here at the same time. It waits for the first one, and then
  -- finds its order.
  insert into public."order" (
    idempotency_key, shop_id, customer_id, items_total, delivery_fee, grand_total,
    payment_method, delivery_address_snapshot, accept_deadline
  )
  select place_order.idempotency_key, place_order.shop_id, me,
    (quote ->> 'items_total')::integer, (quote ->> 'delivery_fee')::integer,
    (quote ->> 'grand_total')::integer, place_order.payment_method,
    jsonb_build_object(
      'label', a.label, 'address', a.address, 'landmark', a.landmark, 'lat', a.lat, 'lng', a.lng
    ),
    now() + make_interval(mins => (
      select s.value::integer from public.app_setting s where s.key = 'order_accept_timeout_min'
    ))
  from public.customer_address a where a.id = place_order.address_id
  on conflict on constraint order_idempotency_key_key do nothing
  returning id into new_id;

  if new_id is null then
    select * into earlier from public."order" o
      where o.idempotency_key = place_order.idempotency_key;
    return private.earlier_order(earlier, me);
  end if;

  insert into public.order_item (
    order_id, node_id, size_variant_id, quantity, ordered_weight, name_snapshot, unit_price, line_total
  )
  select new_id, l.product_id, l.size_id,
    case when l.step is null then l.amount end, case when l.step is not null then l.amount end,
    l.name, l.unit_price, l.line_total
  from jsonb_to_recordset(quote -> 'lines') as l (
    product_id uuid, size_id uuid, amount numeric, step numeric, name text,
    unit_price integer, line_total integer
  );

  return jsonb_build_object('id', new_id, 'is_new', true);
end $$;

create function private.earlier_order(earlier public."order", me uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  if earlier.customer_id is distinct from me then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;
  return jsonb_build_object('id', earlier.id, 'is_new', false);
end $$;

revoke all on function
  public.place_order(uuid, uuid, uuid, jsonb, public.payment_method, bigint) from public, anon;
grant execute on function
  public.place_order(uuid, uuid, uuid, jsonb, public.payment_method, bigint) to authenticated, service_role;
