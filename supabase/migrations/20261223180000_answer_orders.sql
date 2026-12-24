-- Issues #20 and #22: a shop accepts or rejects an order, and an order that nobody answers
-- in time is cancelled.
--
-- The app calls the functions in "public" as the logged-in user. Each one holds the order,
-- checks the permission and the status, and only then writes. The triggers of issue #5
-- write the order_event and the activity log.
--
-- Answers: 403 no permission, 404 the order is gone, 422 a rule says no. A 422 has the text
-- to show in "message", and status, weight or reason in "details".

-- Holds the order until the change is saved, so that two people cannot answer it
-- differently at the same moment.
create function private.order_to_change(order_id uuid, permission public.shop_permission)
returns public."order"
language plpgsql
set search_path = ''
as $$
declare
  held public."order";
begin
  select * into held from public."order" o where o.id = order_to_change.order_id for update;
  if not found then
    raise sqlstate 'PT404' using message = 'This order no longer exists.';
  end if;
  perform private.require_permission(held.shop_id, permission);
  return held;
end;
$$;

-- Someone else, the customer or the timer was faster.
create function private.refuse_status(status public.order_status)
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
    when 'rejected' then 'This order was rejected.'
    when 'cancelled' then 'This order was cancelled.'
  end);
end;
$$;

-- The delivery fee stays as it was at checkout, also when the total goes below or above
-- the limit for free delivery.
create function private.add_up_order(order_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public."order" o
  set items_total = lines.total, grand_total = lines.total + o.delivery_fee
  from (
    select coalesce(sum(i.line_total), 0) as total from public.order_item i
    where i.order_id = add_up_order.order_id and not i.removed_by_seller
  ) lines
  where o.id = add_up_order.order_id;
$$;

-- What the scale says for lines sold by weight: {"<order_item id>": 1.05}. At most 10% above
-- or below the ordered weight, in whole grams or millilitres.
create function private.weigh_order(order_id uuid, weights jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  wrong record;
begin
  if weights = '{}' then
    return;
  end if;
  select i.id, i.name_snapshot as name, i.ordered_weight as ordered into wrong
  from jsonb_each_text(weights) w
  left join public.order_item i
    on i.id = w.key::uuid and i.order_id = weigh_order.order_id
    and i.ordered_weight is not null and not i.removed_by_seller
  where i.id is null or w.value is null
    or round(w.value::numeric, 3) not between i.ordered_weight * 0.9 and i.ordered_weight * 1.1
  order by i.id nulls first
  limit 1;
  if found and wrong.id is null then
    raise sqlstate 'PT404' using message = 'This item is no longer in the order.';
  elsif found then
    perform private.refuse('weight', format('%s has to weigh between %s and %s.', wrong.name,
      trim_scale(ceil(wrong.ordered * 900) / 1000), trim_scale(floor(wrong.ordered * 1100) / 1000)));
  end if;

  update public.order_item i
  set actual_weight = w.weight, line_total = round(i.unit_price * w.weight)
  from (
    select e.key::uuid as id, round(e.value::numeric, 3) as weight from jsonb_each_text(weights) e
  ) w
  where i.id = w.id;
  perform private.add_up_order(weigh_order.order_id);
end;
$$;

-- The same answer again is fine: it is a second tap, or a try that got no answer. With other
-- weights it is another answer, and must not undo what a colleague has weighed since then.
create function public.accept_order(order_id uuid, weights jsonb default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.accept');
begin
  if held.status = 'accepted' and not exists (
    select from jsonb_each_text(weights) w
    left join public.order_item i on i.id = w.key::uuid and i.order_id = held.id
    where i.actual_weight is distinct from round(w.value::numeric, 3)
  ) then
    return;
  end if;
  if held.status <> 'new' then
    perform private.refuse_status(held.status);
  end if;
  perform private.weigh_order(held.id, weights);
  update public."order" o set status = 'accepted' where o.id = held.id;
end;
$$;

-- For what is weighed after accepting, while packing.
create function public.set_weights(order_id uuid, weights jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.accept');
begin
  if held.status not in ('accepted', 'preparing') then
    perform private.refuse_status(held.status);
  end if;
  perform private.weigh_order(held.id, weights);
end;
$$;

create function public.reject_order(order_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.accept');
  why text := btrim(reason, E' \t\r\n');
begin
  if coalesce(why, '') = '' then
    perform private.refuse('reason', 'Choose a reason.');
  end if;
  -- The same answer again: a try that got no answer.
  if held.status = 'rejected' and held.reject_reason = why then
    return;
  end if;
  if held.status <> 'new' then
    perform private.refuse_status(held.status);
  end if;
  update public."order" o set status = 'rejected', reject_reason = why where o.id = held.id;
end;
$$;

revoke all on function public.accept_order, public.set_weights, public.reject_order
from public, anon;
grant execute on function public.accept_order, public.set_weights, public.reject_order
to authenticated, service_role;

-- Nobody answered in time (issue #22) -----------------------------------------

-- The deadlines come from app_setting, and are saved when the time starts to run. An order
-- that someone is answering at this moment is skipped, and looked at again a minute later.
create function private.cancel_expired_orders()
returns void
language sql
set search_path = ''
as $$
  update public."order" o
  set status = 'cancelled', cancelled_by = 'system', cancel_reason = case o.status
    when 'new' then 'No answer from the shop'
    else 'No answer from the customer'
  end
  where o.id in (
    select late.id from public."order" late
    where (late.status = 'new' and late.accept_deadline <= now())
      or (late.status = 'awaiting_customer' and late.confirm_deadline <= now())
    for update skip locked
  );
$$;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('cancel-expired-orders', '* * * * *', 'select private.cancel_expired_orders()');
-- pg_cron writes a line for every run and never deletes one.
select cron.schedule('clear-job-history', '0 22 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);

-- Live updates ----------------------------------------------------------------

-- Tells the order screens of a shop to load again. The message says nothing about the order.
-- It goes to a private channel: with "Postgres changes" even someone without a login could
-- see that an order was placed. When sending fails, the change to the order still counts.
create function private.announce_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send('{}', 'changed', 'orders:' || new.shop_id, true);
  return null;
end;
$$;
create trigger announce
  after insert or update on public."order"
  for each row execute function private.announce_order();

create policy "Listen to the orders of a shop where you may see them"
  on realtime.messages for select to authenticated
  using (
    extension = 'broadcast'
    and realtime.topic() in (
      select 'orders:' || mine from private.shops_where_i_can('orders.view') mine
    )
  );
