-- Issue #85: self pickup. The customer collects the order from the shop.
--
-- An order is a delivery or a pickup, and stays that. Both start the same way. A pickup then
-- goes to Ready for pickup and Picked up, in place of Out for delivery and Delivered.
--
-- Most functions here are the ones from before with a few lines more. The new argument
-- "fulfilment" can be left out, and then means delivery.

create type public.order_fulfilment as enum ('delivery', 'pickup');

alter table public."order"
  add column fulfilment public.order_fulfilment not null default 'delivery',
  alter column delivery_address_snapshot drop not null,
  add constraint order_address_only_for_delivery
    check ((fulfilment = 'delivery') = (delivery_address_snapshot is not null)),
  add constraint order_pickup_has_no_fee
    check (fulfilment = 'delivery' or delivery_fee = 0),
  add constraint order_status_fits_fulfilment
    check (case fulfilment
      when 'delivery' then status not in ('ready_for_pickup', 'picked_up')
      else status not in ('out_for_delivery', 'delivered')
    end),
  add constraint order_picked_up_needs_payment
    check (status <> 'picked_up' or payment_method_recorded is not null);
comment on column public."order".payment_method_recorded is
  'What the seller recorded on delivery or pickup. When the customer marks the pickup, what they chose at checkout.';

-- Prices and ordering ------------------------------------------------------------------

drop function private.quote(public.shop, double precision, double precision, jsonb);
create function private.quote(
  shop public.shop, lat double precision, lng double precision, cart jsonb,
  fulfilment public.order_fulfilment default 'delivery'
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

  fee := case
    when fulfilment = 'pickup' or items_total >= shop.free_delivery_above then 0
    else shop.delivery_fee
  end;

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

-- With where the shop is, for who collects the order.
drop function public.quote_order(uuid, uuid, jsonb);
create function public.quote_order(
  shop_id uuid, address_id uuid, cart jsonb,
  fulfilment public.order_fulfilment default 'delivery'
)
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

  return private.quote(shop, place.lat, place.lng, quote_order.cart, quote_order.fulfilment)
    || jsonb_build_object(
    'accepted_payment_methods', shop.accepted_payment_methods,
    'upi_id', shop.upi_id,
    'upi_qr_url', shop.upi_qr_url,
    'shop_address', shop.address,
    'shop_lat', shop.lat,
    'shop_lng', shop.lng
  );
end $$;

drop function public.place_order(uuid, uuid, uuid, jsonb, public.payment_method, bigint);
create function public.place_order(
  idempotency_key uuid, shop_id uuid, address_id uuid, cart jsonb,
  payment_method public.payment_method, seen_total bigint,
  fulfilment public.order_fulfilment default 'delivery'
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
  quote := public.quote_order(shop_id, address_id, cart, fulfilment);

  case quote ->> 'blocked_by'
    when 'address' then
      perform private.refuse('address', (quote ->> 'shop_name') || case
        when fulfilment = 'pickup' then ' does not take orders from this address right now.'
        else ' can''t deliver to this address right now.'
      end);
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
    payment_method, fulfilment, delivery_address_snapshot, accept_deadline
  )
  select place_order.idempotency_key, place_order.shop_id, me,
    (quote ->> 'items_total')::integer, (quote ->> 'delivery_fee')::integer,
    (quote ->> 'grand_total')::integer, place_order.payment_method,
    place_order.fulfilment,
    -- For a pickup the shop does not need to know where the customer lives.
    case when place_order.fulfilment = 'delivery' then jsonb_build_object(
      'label', a.label, 'address', a.address, 'landmark', a.landmark, 'lat', a.lat, 'lng', a.lng
    ) end,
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

revoke all on function public.quote_order, public.place_order from public, anon;
grant execute on function public.quote_order, public.place_order to authenticated, service_role;

-- The steps ----------------------------------------------------------------------------

create or replace function private.has_open_orders(product_id uuid, size_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.order_item i
    join public."order" o on o.id = i.order_id
    where i.node_id = product_id
      and (size_id is null or i.size_variant_id = size_id)
      and not i.removed_by_seller
      and o.status not in ('delivered', 'picked_up', 'rejected', 'cancelled')
  );
$$;

create or replace function private.refuse_status(status public.order_status)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  perform private.refuse('status', case status
    when 'new' then 'This order is not accepted yet.'
    when 'awaiting_customer' then 'This order is waiting for the customer.'
    when 'accepted' then 'This order is already accepted.'
    when 'preparing' then 'This order is already being prepared.'
    when 'out_for_delivery' then 'This order is already out for delivery.'
    when 'delivered' then 'This order is already delivered.'
    when 'ready_for_pickup' then 'This order is already ready for pickup.'
    when 'picked_up' then 'This order is already picked up.'
    when 'rejected' then 'This order was rejected.'
    when 'cancelled' then 'This order was cancelled.'
  end);
end;
$$;

-- Preparing can be skipped. The last step needs what the customer paid with.
create or replace function public.set_order_status(
  order_id uuid,
  status public.order_status,
  payment_method public.payment_method default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.update');
  next public.order_status := set_order_status.status;
  paid_with public.payment_method := set_order_status.payment_method;
  is_pickup boolean := held.fulfilment = 'pickup';
  on_the_way public.order_status := case when is_pickup then 'ready_for_pickup' else 'out_for_delivery' end;
  done public.order_status := case when is_pickup then 'picked_up' else 'delivered' end;
begin
  if next is null or next not in ('preparing', on_the_way, done) then
    perform private.refuse('status', case
      when is_pickup then 'Choose Preparing, Ready for pickup or Picked up.'
      else 'Choose Preparing, Out for delivery or Delivered.'
    end);
  end if;
  if next = done and paid_with is null then
    perform private.refuse('payment', 'Choose how the customer paid.');
  end if;
  -- The same step again: a second tap, or a try that got no answer.
  if held.status = next and (next <> done or held.payment_method_recorded = paid_with) then
    return;
  end if;
  if next = done and held.status in ('accepted', 'preparing') then
    perform private.refuse('status', case
      when is_pickup then 'This order is not ready for pickup yet.'
      else 'This order is not out for delivery yet.'
    end);
  end if;
  if not (case next
    when 'preparing' then held.status = 'accepted'
    when on_the_way then held.status in ('accepted', 'preparing')
    -- The customer can mark a pickup too, and then nobody asked how they paid. The shop can
    -- still correct that.
    else held.status = on_the_way or (is_pickup and held.status = done)
  end) then
    perform private.refuse_status(held.status);
  end if;

  update public."order" o
  set status = next, payment_method_recorded = case when next = done then paid_with end
  where o.id = held.id;
end;
$$;

-- For the customer who has collected the order. The way to pay from checkout counts as what
-- they paid with. Marking it again is fine, also after the shop did it.
create function public.pick_up_my_order(order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.my_order_to_change(order_id);
begin
  if held.status = 'picked_up' then
    return;
  end if;
  if held.fulfilment = 'pickup' and held.status in ('accepted', 'preparing') then
    perform private.refuse('status', 'This order is not ready for pickup yet.');
  end if;
  if held.status <> 'ready_for_pickup' then
    perform private.refuse_status(held.status);
  end if;
  update public."order" o
  set status = 'picked_up', payment_method_recorded = o.payment_method
  where o.id = held.id;
end;
$$;
revoke all on function public.pick_up_my_order from public, anon;
grant execute on function public.pick_up_my_order to authenticated, service_role;

-- For the shop, after accepting. A new order is rejected instead. An order that nobody came
-- to collect is still in the shop, so it can be cancelled too.
create or replace function public.cancel_order(order_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.update');
  why text := btrim(reason, E' \t\r\n');
begin
  if coalesce(why, '') = '' then
    perform private.refuse('reason', 'Choose a reason.');
  end if;
  -- The same answer again: a try that got no answer.
  if held.status = 'cancelled' and held.cancelled_by = 'staff' and held.cancel_reason = why then
    return;
  end if;
  if held.status not in ('accepted', 'preparing', 'ready_for_pickup') then
    perform private.refuse_status(held.status);
  end if;
  update public."order" o
  set status = 'cancelled', cancelled_by = 'staff', cancel_reason = why
  where o.id = held.id;
end;
$$;

-- Numbers and alerts -------------------------------------------------------------------

-- "delivered" counts every order that reached its customer, also the ones picked up.
create or replace function private.shop_numbers(in_shop uuid, at timestamptz default now())
returns jsonb
language sql
stable
set search_path = ''
as $$
  with clock as (select shop_numbers.at at time zone 'Asia/Kolkata' as t),
  periods as (
    select p.name, p.starts at time zone 'Asia/Kolkata' as starts
    from clock c
    cross join lateral (
      values ('today', date_trunc('day', c.t)), ('week', date_trunc('week', c.t))
    ) as p (name, starts)
  ),
  orders as (
    select p.name as period, o.status, o.grand_total,
      -- The shop has answered when it accepts, and also when it removes something and asks
      -- the customer first.
      (
        select min(e.created_at) - o.created_at from public.order_event e
        where e.order_id = o.id and e.from_status = 'new'
          and e.to_status in ('accepted', 'awaiting_customer')
      ) as time_to_accept,
      -- A customer who cancels is a reason of its own, whatever they wrote.
      case when o.cancelled_by is distinct from 'customer' then coalesce(o.reject_reason, o.cancel_reason) end as reason,
      o.cancelled_by
    from periods p
    join public."order" o
      on o.shop_id = in_shop and o.created_at >= p.starts and o.created_at <= shop_numbers.at
  ),
  totals as (
    select o.period, count(*) as orders,
      count(*) filter (where o.status in ('delivered', 'picked_up')) as delivered,
      coalesce(sum(o.grand_total) filter (where o.status in ('delivered', 'picked_up')), 0) as delivered_value,
      count(o.time_to_accept) as accepted,
      round(extract(epoch from avg(o.time_to_accept))) as seconds_to_accept
    from orders o group by o.period
  ),
  reasons as (
    select o.period, o.status, o.cancelled_by, o.reason, count(*) as orders
    from orders o where o.status in ('rejected', 'cancelled')
    group by o.period, o.status, o.cancelled_by, o.reason
  )
  select jsonb_object_agg(p.name, jsonb_build_object(
    'orders', coalesce(t.orders, 0),
    'delivered', coalesce(t.delivered, 0),
    'delivered_value', coalesce(t.delivered_value, 0),
    'accepted', coalesce(t.accepted, 0),
    'seconds_to_accept', t.seconds_to_accept,
    'ended', coalesce((
      select jsonb_agg(jsonb_build_object(
        'status', r.status, 'cancelled_by', r.cancelled_by, 'reason', r.reason, 'orders', r.orders
      ) order by r.orders desc, r.status, r.reason)
      from reasons r where r.period = p.name
    ), '[]')
  ))
  from periods p left join totals t on t.period = p.name
$$;

-- "by_customer" says who marked a pickup, so that the alert goes to the other side.
create or replace function public.push_for_event(event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.pushed_event (event_id)
  select e.id from public.order_event e where e.id = push_for_event.event_id
  on conflict do nothing;
  if not found then
    return null;
  end if;

  return (
    select jsonb_build_object(
      'order_id', o.id,
      'from_status', e.from_status,
      'to_status', e.to_status,
      'cancelled_by', o.cancelled_by,
      'by_customer', coalesce(e.actor_id = o.customer_id, false),
      'reason', coalesce(o.reject_reason, o.cancel_reason),
      'grand_total', o.grand_total,
      'shop_name', s.name,
      'customer_tokens', (
        select coalesce(jsonb_agg(d.fcm_token), '[]') from public.device d where d.user_id = o.customer_id
      ),
      'shop_tokens', (
        select coalesce(jsonb_agg(d.fcm_token), '[]') from public.device d
        where d.user_id = s.owner_user_id
          or d.user_id in (
            select m.user_id from public.staff_member m where m.shop_id = s.id and m.receives_order_alerts
          )
      )
    )
    from public.order_event e
    join public."order" o on o.id = e.order_id
    join public.shop s on s.id = o.shop_id
    where e.id = push_for_event.event_id
  );
end;
$$;
