-- Issue #21: a shop takes unavailable items out of an order, moves the order on until it is
-- delivered, or cancels it.
--
-- Called and answered like the functions in 20261223180000_answer_orders.sql. The "details"
-- of a 422 are status, reason, items, weight or payment.

-- For whole lines of a new order. The customer then has to confirm what is left. Weights that
-- were entered already go along, so that the customer sees the right total.
create function public.remove_items(
  order_id uuid,
  item_ids uuid[],
  also_out_of_stock boolean default false,
  weights jsonb default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.accept');
begin
  if coalesce(cardinality(item_ids), 0) = 0 then
    perform private.refuse('items', 'Choose at least one item.');
  end if;
  if exists (
    select from unnest(item_ids) wanted
    where not exists (select from public.order_item i where i.id = wanted and i.order_id = held.id)
  ) then
    raise sqlstate 'PT404' using message = 'This item is no longer in the order.';
  end if;
  -- The same answer again is fine: it is a second tap, or a try that got no answer. With other
  -- weights, or a stock that does not match what was chosen, it can be another answer. The shop
  -- then hears how the order is now, and not that everything was saved.
  if held.status = 'awaiting_customer' and not exists (
    select from public.order_item i
    left join public.product_details d on d.node_id = i.node_id
    left join public.size_variant v on v.id = i.size_variant_id
    where i.order_id = held.id and (
      i.removed_by_seller <> (i.id = any(item_ids))
      or (i.id = any(item_ids) and coalesce(v.in_stock, d.in_stock) = also_out_of_stock)
    )
  ) and not exists (
    select from jsonb_each_text(weights) w
    left join public.order_item i on i.id = w.key::uuid and i.order_id = held.id
    where i.actual_weight is distinct from round(w.value::numeric, 3)
  ) then
    return;
  end if;
  if held.status <> 'new' then
    perform private.refuse_status(held.status);
  end if;
  if not exists (
    select from public.order_item i where i.order_id = held.id and i.id <> all(item_ids)
  ) then
    perform private.refuse('items', 'That is every item. Reject the order instead.');
  end if;

  perform private.weigh_order(held.id, weights);
  if also_out_of_stock then
    -- It checks stock.edit. A product that was deleted meanwhile has no row to join.
    perform public.set_stock(i.node_id, false, i.size_variant_id)
    from public.order_item i
    join public.product_details d on d.node_id = i.node_id
    where i.id = any(item_ids);
  end if;
  update public.order_item i set removed_by_seller = true where i.id = any(item_ids);
  perform private.add_up_order(held.id);
  update public."order" o
  set status = 'awaiting_customer', confirm_deadline = now() + make_interval(mins => (
    select s.value::integer from public.app_setting s where s.key = 'customer_confirm_timeout_min'
  ))
  where o.id = held.id;
end;
$$;

-- Preparing can be skipped. Delivered needs what the customer paid with.
create function public.set_order_status(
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
begin
  if next is null or next not in ('preparing', 'out_for_delivery', 'delivered') then
    perform private.refuse('status', 'Choose Preparing, Out for delivery or Delivered.');
  end if;
  if next = 'delivered' and paid_with is null then
    perform private.refuse('payment', 'Choose how the customer paid.');
  end if;
  -- The same step again: a second tap, or a try that got no answer.
  if held.status = next and (next <> 'delivered' or held.payment_method_recorded = paid_with) then
    return;
  end if;
  if next = 'delivered' and held.status in ('accepted', 'preparing') then
    perform private.refuse('status', 'This order is not out for delivery yet.');
  end if;
  if not (case next
    when 'preparing' then held.status = 'accepted'
    when 'out_for_delivery' then held.status in ('accepted', 'preparing')
    else held.status = 'out_for_delivery'
  end) then
    perform private.refuse_status(held.status);
  end if;

  update public."order" o
  set status = next, payment_method_recorded = case when next = 'delivered' then paid_with end
  where o.id = held.id;
end;
$$;

-- For the shop, after accepting. A new order is rejected instead.
create function public.cancel_order(order_id uuid, reason text)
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
  if held.status not in ('accepted', 'preparing') then
    perform private.refuse_status(held.status);
  end if;
  update public."order" o
  set status = 'cancelled', cancelled_by = 'staff', cancel_reason = why
  where o.id = held.id;
end;
$$;

revoke all on function public.remove_items, public.set_order_status, public.cancel_order
from public, anon;
grant execute on function public.remove_items, public.set_order_status, public.cancel_order
to authenticated, service_role;
