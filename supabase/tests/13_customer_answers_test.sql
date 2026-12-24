-- Issue #23: the customer confirms a changed order, or cancels.
begin;
\ir fixtures.psql
select plan(29);

-- order_1 is from customer_1 at shop A. It gets a second line, so that one can be removed.
insert into public.catalog_node (id, shop_id, node_type, name, depth, sort_order) values
  (tests.id('eggs'), tests.id('shop_a'), 'product', 'Eggs', 1, 4);
insert into public.product_details (node_id, unit, variant_mode, selling_price) values
  (tests.id('eggs'), 'dozen', 'none', 4000);
insert into public.order_item (id, order_id, node_id, name_snapshot, quantity, unit_price, line_total) values
  (tests.id('item_eggs'), tests.id('order_1'), tests.id('eggs'), 'Eggs', 1, 4000, 4000);
update public."order" set items_total = 16000, delivery_fee = 2000, grand_total = 18000 where id = tests.id('order_1');

create function tests.confirm(name text) returns text language sql as $$
  select tests.outcome(format('select public.confirm_order(%L)', tests.id(name)))
$$;
create function tests.cancel(name text) returns text language sql as $$
  select tests.outcome(format('select public.cancel_my_order(%L)', tests.id(name)))
$$;
create function tests.order_now(name text) returns text language sql stable security definer as $$
  select concat_ws(' ', o.status, o.cancelled_by, o.grand_total) from public."order" o where o.id = tests.id(name)
$$;
create function tests.set_status(name text, status public.order_status) returns void
language sql security definer as $$
  update public."order" o
  set status = set_status.status,
    payment_method_recorded = case when set_status.status = 'delivered' then 'cash'::public.payment_method end,
    reject_reason = case when set_status.status = 'rejected' then 'Too busy' end,
    cancelled_by = case when set_status.status = 'cancelled' then 'system'::public.order_canceller end,
    confirm_deadline = case when set_status.status = 'awaiting_customer' then now() end
  where o.id = tests.id(name)
$$;
create function tests.last_event(name text) returns text language sql stable security definer as $$
  select format('%s > %s by %s', e.from_status, e.to_status,
    case e.actor_id when tests.id('customer_1') then 'customer_1' else 'someone else' end)
  from public.order_event e where e.order_id = tests.id(name) and e.to_status = (select status from public."order" where id = tests.id(name))
  order by e.created_at desc limit 1
$$;
grant execute on all functions in schema tests to authenticated;

-- Confirming, after the shop really took an item out
select tests.login('customer_1');
select is(tests.confirm('order_1'), '422 status This order is not accepted yet.', 'there is nothing to confirm yet');
select tests.logout();
select tests.login('handler_a');
select public.remove_items(tests.id('order_1'), array[tests.id('item_eggs')]);
select is(tests.confirm('order_1'), '404 This order no longer exists.', 'the shop cannot confirm for the customer');
select is(tests.cancel('order_1'), '404 This order no longer exists.', 'nor cancel as the customer');
select tests.logout();
select tests.login('customer_2');
select is(tests.confirm('order_1'), '404 This order no longer exists.', 'another customer cannot confirm');
select is(tests.cancel('order_1'), '404 This order no longer exists.', 'nor cancel');
select tests.logout();
select tests.login('stranger');
select is(tests.confirm('order_1'), '404 This order no longer exists.', 'nor someone without a profile');
select tests.logout();
select is(tests.order_now('order_1'), 'awaiting_customer 14000', 'the order still waits, with the new total');
select tests.login('customer_1');
select is(tests.confirm('order_1'), 'done', 'the customer confirms');
select is(tests.order_now('order_1'), 'accepted 14000', 'then it is accepted, for the new total');
select is(tests.last_event('order_1'), 'awaiting_customer > accepted by customer_1', 'the history says who did it');
select is(tests.confirm('order_1'), 'done', 'a second tap is fine');
select is(tests.cancel('order_1'), '422 status This order is already accepted.', 'after that the customer cannot cancel');
select tests.logout();

-- Cancelling
select tests.set_status('order_1', 'new');
select tests.login('customer_1');
select is(tests.cancel('order_1'), 'done', 'a new order can be cancelled');
select is(tests.order_now('order_1'), 'cancelled customer 14000', 'by the customer');
select is(tests.last_event('order_1'), 'new > cancelled by customer_1', 'the history says who did it');
select is(tests.cancel('order_1'), 'done', 'a second tap is fine');
select is(tests.confirm('order_1'), '422 status This order was cancelled.', 'it cannot be confirmed any more');
select tests.logout();
select tests.set_status('order_1', 'awaiting_customer');
select tests.login('customer_1');
select is(tests.cancel('order_1'), 'done', 'a changed order can be declined');
select is(tests.order_now('order_1'), 'cancelled customer 14000', 'which cancels it');
select tests.logout();

-- Every other status refuses both
create function pg_temp.both(status public.order_status) returns text language plpgsql as $$
declare answer text;
begin
  perform tests.set_status('order_1', status);
  perform tests.login('customer_1');
  answer := tests.confirm('order_1') || ' / ' || tests.cancel('order_1');
  perform tests.logout();
  return answer;
end $$;
select is(pg_temp.both('preparing'), '422 status This order is already being prepared. / 422 status This order is already being prepared.', 'preparing');
select is(pg_temp.both('out_for_delivery'), '422 status This order is already out for delivery. / 422 status This order is already out for delivery.', 'out for delivery');
select is(pg_temp.both('delivered'), '422 status This order is already delivered. / 422 status This order is already delivered.', 'delivered');
select is(pg_temp.both('rejected'), '422 status This order was rejected. / 422 status This order was rejected.', 'rejected');
select is(pg_temp.both('cancelled'), '422 status This order was cancelled. / 422 status This order was cancelled.', 'cancelled because time ran out');
select is(tests.order_now('order_1'), 'cancelled system 14000', 'and changes nothing');

select ok(not has_function_privilege('anon', 'public.confirm_order(uuid)', 'execute'), 'only logged in people confirm');
select ok(not has_function_privilege('anon', 'public.cancel_my_order(uuid)', 'execute'), 'or cancel');

-- Live updates. See 11_answer_orders_test.sql about the skipping.
create function tests.who_listens(topic text) returns text language plpgsql as $$
begin
  perform realtime.send('{}', 'changed', who_listens.topic, true);
  return tests.who_can('select 1 from realtime.messages');
end $$;
select case when to_regclass('realtime.messages_' || to_char(now() at time zone 'utc', 'YYYY_MM_DD')) is null
  then skip('Realtime has not run today. "supabase start" starts it.', 2)
  else collect_tap(
    ok(exists (
      select from realtime.messages
      where topic = 'customer:' || tests.id('customer_1') and event = 'changed' and private and payload - 'id' = '{}'
    ), 'a change tells the customer, without any details'),
    is(tests.who_listens('customer:' || tests.id('customer_1')), 'customer_1', 'and nobody else'))
end;

select * from finish();
rollback;
