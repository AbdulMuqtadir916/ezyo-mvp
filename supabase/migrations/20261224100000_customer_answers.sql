-- Issue #23: a customer confirms an order that the shop changed, or cancels an order.
--
-- Called and answered like the functions in 20261223180000_answer_orders.sql. The "details"
-- of a 422 are always status.

-- Holds the order, like private.order_to_change does for a shop. The order of someone else
-- looks the same as one that does not exist.
create function private.my_order_to_change(order_id uuid)
returns public."order"
language plpgsql
set search_path = ''
as $$
declare
  held public."order";
begin
  select * into held from public."order" o
  where o.id = my_order_to_change.order_id and o.customer_id = private.me()
  for update;
  if not found then
    raise sqlstate 'PT404' using message = 'This order no longer exists.';
  end if;
  return held;
end;
$$;

-- Confirming an accepted order again is fine: it is a second tap, or a try that got no answer.
create function public.confirm_order(order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.my_order_to_change(order_id);
begin
  if held.status = 'accepted' then
    return;
  end if;
  if held.status <> 'awaiting_customer' then
    perform private.refuse_status(held.status);
  end if;
  update public."order" o set status = 'accepted' where o.id = held.id;
end;
$$;

-- Until the shop accepts. For an order that the shop changed, this is how to decline.
create function public.cancel_my_order(order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.my_order_to_change(order_id);
begin
  -- The same answer again: a try that got no answer.
  if held.status = 'cancelled' and held.cancelled_by = 'customer' then
    return;
  end if;
  if held.status not in ('new', 'awaiting_customer') then
    perform private.refuse_status(held.status);
  end if;
  update public."order" o set status = 'cancelled', cancelled_by = 'customer' where o.id = held.id;
end;
$$;

revoke all on function public.confirm_order, public.cancel_my_order from public, anon;
grant execute on function public.confirm_order, public.cancel_my_order to authenticated, service_role;

-- Live updates ----------------------------------------------------------------

-- Like private.announce_order, for the order screens of the customer.
create function private.announce_to_customer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send('{}', 'changed', 'customer:' || new.customer_id, true);
  return null;
end;
$$;
create trigger announce_to_customer
  after insert or update on public."order"
  for each row execute function private.announce_to_customer();

create policy "Listen to your own orders"
  on realtime.messages for select to authenticated
  using (extension = 'broadcast' and realtime.topic() = 'customer:' || (select private.me()));
