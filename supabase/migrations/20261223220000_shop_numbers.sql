-- Issue #28: how a shop is doing, for its owner. Today starts at midnight and the week on
-- Monday, in India. An order counts for the day it was placed.
create function private.shop_numbers(in_shop uuid, at timestamptz default now())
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
      count(*) filter (where o.status = 'delivered') as delivered,
      coalesce(sum(o.grand_total) filter (where o.status = 'delivered'), 0) as delivered_value,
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

create function public.shop_numbers(shop_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_owner(shop_id);
  return private.shop_numbers(shop_id);
end;
$$;

revoke all on function public.shop_numbers from public, anon;
grant execute on function public.shop_numbers to authenticated, service_role;
