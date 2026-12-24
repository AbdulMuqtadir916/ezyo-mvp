-- Issues #20 and #22: a shop accepts, weighs or rejects an order, and orders that nobody
-- answers are cancelled.
begin;
\ir fixtures.psql
select plan(59);

create function tests.accept(name text, weights text default '{}') returns text language sql as $$
  select tests.outcome(format('select public.accept_order(%L, %L)', tests.id(name), weights))
$$;
create function tests.weigh(name text, weights text) returns text language sql as $$
  select tests.outcome(format('select public.set_weights(%L, %L)', tests.id(name), weights))
$$;
create function tests.reject(name text, reason text) returns text language sql as $$
  select tests.outcome(format('select public.reject_order(%L, %L)', tests.id(name), reason))
$$;
-- {"<id of this line>": 1.05}
create function tests.line(name text, weight numeric) returns text language sql as $$
  select jsonb_build_object(tests.id(name), weight)::text
$$;
-- The status and the money of an order, in one line.
create function tests.order_now(name text) returns text language sql stable security definer as $$
  select format('%s %s + %s = %s', o.status, o.items_total, o.delivery_fee, o.grand_total)
  from public."order" o where o.id = tests.id(name)
$$;
create function tests.line_now(name text) returns text language sql stable security definer as $$
  select concat_ws(' ', i.ordered_weight, i.actual_weight, i.line_total)
  from public.order_item i where i.id = tests.id(name)
$$;
-- Everyone who may join this private channel. Realtime asks the policy in the same way.
create function tests.who_listens(topic text) returns text language plpgsql as $$
begin
  perform realtime.send('{}', 'changed', who_listens.topic, true);
  return tests.who_can('select 1 from realtime.messages');
end $$;
create function tests.set_status(name text, status public.order_status) returns void
language sql security definer as $$
  update public."order" o set status = set_status.status where o.id = tests.id(name)
$$;

-- An order in shop A with everything in it: by weight, by count, and a line taken out.
insert into public."order" (id, idempotency_key, shop_id, customer_id, items_total, delivery_fee,
    grand_total, payment_method, delivery_address_snapshot, accept_deadline) values
  (tests.id('big'), tests.id('big'), tests.id('shop_a'), tests.id('customer_1'), 18667, 2000, 20667,
    'upi', '{}', now() + interval '15 minutes');
insert into public.order_item (id, order_id, node_id, name_snapshot, quantity, ordered_weight,
    unit_price, line_total, removed_by_seller) values
  (tests.id('apples_line'), tests.id('big'), tests.id('apples'), 'Apples', null, 0.75, 12000, 9000, false),
  (tests.id('plums_line'), tests.id('big'), tests.id('plums'), 'Plums', null, 0.5, 3333, 1667, false),
  (tests.id('eggs_line'), tests.id('big'), null, 'Eggs', 2, null, 4000, 8000, false),
  (tests.id('flour_line'), tests.id('big'), null, 'Flour', null, 1, 5000, 5000, true);

-- Who may do it -----------------------------------------------------------------

select is(tests.who_can(format('select public.accept_order(%L)', tests.id('order_1'))),
  'handler_a manager_a owner_a', 'only people with orders.accept in this shop accept an order');
select is(tests.who_can(format('select public.reject_order(%L, ''Too busy'')', tests.id('order_1'))),
  'handler_a manager_a owner_a', 'and reject one');
select tests.set_status('order_1', 'accepted');
select is(tests.who_can(format('select public.set_weights(%L, %L)', tests.id('order_1'), tests.line('item_1', 1))),
  'handler_a manager_a owner_a', 'and weigh one');
select tests.set_status('order_1', 'new');
select is(array(
    select p.proname::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in ('accept_order', 'reject_order', 'set_weights')
      and has_function_privilege('anon', p.oid, 'execute')
  ), '{}', 'nobody does it without a login');
select tests.login('customer_1');
select is(tests.accept('big'), '403 You do not have permission to do this.', 'a customer gets a 403 for the own order');
select tests.login('owner_b');
select is(tests.reject('big', 'Too busy'), '403 You do not have permission to do this.', 'and so does another shop');
select tests.login('handler_a');
select is(tests.accept('nothing'), '404 This order no longer exists.', 'an order that does not exist');

-- Accepting, with what the scale says ---------------------------------------------

select is(tests.accept('big', tests.line('apples_line', 0.826)),
  '422 weight Apples has to weigh between 0.675 and 0.825.', 'more than 10% above is refused');
select is(tests.accept('big', tests.line('apples_line', 0.674)),
  '422 weight Apples has to weigh between 0.675 and 0.825.', 'more than 10% below is refused');
select is(tests.accept('big', tests.line('apples_line', null)),
  '422 weight Apples has to weigh between 0.675 and 0.825.', 'no weight is refused');
select is(tests.accept('big', tests.line('eggs_line', 2)),
  '404 This item is no longer in the order.', 'eggs are not weighed');
select is(tests.accept('big', tests.line('flour_line', 1)),
  '404 This item is no longer in the order.', 'a line that was taken out is not weighed');
select is(tests.accept('big', tests.line('item_2', 1)),
  '404 This item is no longer in the order.', 'nor is a line of another order');
select is(tests.accept('big', (tests.line('apples_line', 0.8)::jsonb || tests.line('plums_line', 0.6)::jsonb)::text),
  '422 weight Plums has to weigh between 0.45 and 0.55.', 'one wrong weight');
select is(tests.order_now('big'), 'new 18667 + 2000 = 20667', 'changes nothing at all');
select is(tests.line_now('apples_line'), '0.750 9000', 'also not on the line that was right');

select is(tests.accept('big', tests.line('apples_line', 0.8251)), 'done', 'exactly 10% above, after rounding to a gram');
select is(tests.line_now('apples_line'), '0.750 0.825 9900', 'gives the line a new price');
select is(tests.order_now('big'), 'accepted 19567 + 2000 = 21567', 'and the order new totals, with the same delivery fee');
select is(tests.line_now('flour_line'), '1.000 5000', 'the line that was taken out does not count');
select results_eq(
  $$ select from_status::text, actor_id from public.order_event
     where order_id = tests.id('big') and to_status = 'accepted' $$,
  $$ values ('new', tests.id('handler_a')) $$, 'the history says who accepted it');
select is(tests.accept('big', tests.line('apples_line', 0.8251)), 'done', 'a second tap is fine');
select is(tests.accept('big'), 'done', 'also without the weights');
select is(tests.order_now('big'), 'accepted 19567 + 2000 = 21567', 'and changes nothing');
select is((select count(*) from public.order_event where order_id = tests.id('big')), 2::bigint,
  'the history has it once');
select is(tests.accept('order_1'), 'done', 'without weights');
select is(tests.order_now('order_1'), 'accepted 12000 + 0 = 12000', 'the totals stay as they were');

-- Weighing while packing -----------------------------------------------------------

select is(tests.weigh('big', tests.line('plums_line', 0.525)), 'done', 'a weight after accepting');
select is(tests.line_now('plums_line'), '0.500 0.525 1750', 'is rounded to whole paise');
select is(tests.order_now('big'), 'accepted 19650 + 2000 = 21650', 'and added up');
select is(tests.accept('big', tests.line('plums_line', 0.5)),
  '422 status This order is already accepted.', 'accepting with an older weight is another answer');
select is(tests.line_now('plums_line'), '0.500 0.525 1750', 'and does not undo the newer one');
select tests.set_status('big', 'preparing');
select is(tests.weigh('big', tests.line('apples_line', 0.75)), 'done', 'while preparing');
select is(tests.order_now('big'), 'preparing 18750 + 2000 = 20750', 'a weight can be put right');
select is(tests.accept('big'), '422 status This order is already being prepared.', 'but it cannot be accepted again');
select tests.set_status('big', 'out_for_delivery');
select is(tests.weigh('big', tests.line('apples_line', 0.8)),
  '422 status This order is already out for delivery.', 'after that the weight stays');
select tests.set_status('big', 'new');
select is(tests.weigh('big', tests.line('apples_line', 0.8)),
  '422 status This order is not accepted yet.', 'before accepting, weights go with accept_order');

select tests.logout();
select results_eq(
  $$ select before ->> 'actual_weight', after ->> 'actual_weight', actor_id, shop_id from public.activity_log
     where entity_id = tests.id('plums_line') and action = 'update' $$,
  $$ values (null, '0.525', tests.id('handler_a'), tests.id('shop_a')) $$,
  'the log says who weighed what');

-- Rejecting -------------------------------------------------------------------------

select tests.login('handler_a');
select is(tests.reject('big', null), '422 reason Choose a reason.', 'no reason is refused');
select is(tests.reject('big', E' \n '), '422 reason Choose a reason.', 'an empty reason is refused');
select is(tests.order_now('big'), 'new 18750 + 2000 = 20750', 'and the order is still new');
select is(tests.reject('big', ' Out of stock '), 'done', 'with a reason');
select is((select status || ' ' || reject_reason from public."order" where id = tests.id('big')),
  'rejected Out of stock', 'it is saved');
select is(tests.reject('big', 'Out of stock'), 'done', 'the same again is fine');
select is(tests.reject('big', 'Too busy'), '422 status This order was rejected.', 'another reason is not');
select is(tests.accept('big'), '422 status This order was rejected.', 'nor is accepting it');
select is(tests.reject('order_1', 'Too busy'), '422 status This order is already accepted.',
  'an accepted order is not rejected any more');

-- Nobody answers ---------------------------------------------------------------------

select tests.logout();
insert into public."order" (id, idempotency_key, shop_id, customer_id, status, items_total, delivery_fee,
    grand_total, payment_method, delivery_address_snapshot, accept_deadline, confirm_deadline)
  select tests.id(o.name), tests.id(o.name), tests.id('shop_a'), tests.id('customer_1'),
    o.status::public.order_status, 100, 0, 100, 'cash', '{}', now() + o.accept, now() + o.confirm
  from (values
    ('late new', 'new', interval '-1 second', null::interval),
    ('answered late', 'new', interval '-1 second', null),
    ('new', 'new', interval '1 second', null),
    ('late waiting', 'awaiting_customer', interval '-9 minutes', interval '-1 second'),
    ('waiting', 'awaiting_customer', interval '-9 minutes', interval '1 second'),
    ('accepted', 'accepted', interval '-9 minutes', null)
  ) as o (name, status, accept, confirm);
select tests.login('handler_a');
select is(tests.accept('answered late'), 'done', 'until the timer runs, a late answer still counts');
select tests.logout();
select lives_ok('select private.cancel_expired_orders()', 'the timer runs');
select results_eq(
  $$ select o.name, x.status::text, x.cancelled_by::text, x.cancel_reason
     from unnest('{late new,answered late,new,late waiting,waiting,accepted}'::text[]) with ordinality as o (name, place)
     join public."order" x on x.id = tests.id(o.name) order by o.place $$,
  $$ values
    ('late new', 'cancelled', 'system', 'No answer from the shop'),
    ('answered late', 'accepted', null, null),
    ('new', 'new', null, null),
    ('late waiting', 'cancelled', 'system', 'No answer from the customer'),
    ('waiting', 'awaiting_customer', null, null),
    ('accepted', 'accepted', null, null) $$,
  'only orders whose time is up are cancelled, by the system');
select results_eq(
  $$ select from_status::text, actor_id from public.order_event
     where to_status = 'cancelled' and order_id in (tests.id('late new'), tests.id('late waiting'))
     order by 1 $$,
  $$ values ('awaiting_customer', null::uuid), ('new', null) $$, 'the history says that nobody did it');
select tests.login('handler_a');
select is(tests.accept('late new'), '422 status This order was cancelled.', 'too late to accept');
select is(tests.accept('late waiting'), '422 status This order was cancelled.', 'for a changed order too');
select is(tests.accept('waiting'), '422 status This order is waiting for the customer.',
  'the shop cannot answer for the customer');
select tests.logout();
select results_eq(
  $$ select schedule, command, active from cron.job where jobname = 'cancel-expired-orders' $$,
  $$ values ('* * * * *', 'select private.cancel_expired_orders()', true) $$, 'the timer runs every minute');

-- Live updates ------------------------------------------------------------------------

select is_empty(
  $$ select 1 from pg_publication_tables where pubname = 'supabase_realtime' $$,
  'no table is sent out live, because someone without a login could count the changes');
-- Realtime makes the table for today when it starts. "db start" does not start Realtime.
select case when to_regclass('realtime.messages_' || to_char(now() at time zone 'utc', 'YYYY_MM_DD')) is null
  then skip('Realtime has not run today. "supabase start" starts it.', 3)
  else collect_tap(
    -- Two orders of the first test shop were changed in the last statement of its own.
    results_eq(
      $$ select distinct topic, event, private, payload - 'id' from realtime.messages
         where topic = 'orders:' || tests.id('shop_a') $$,
      $$ values ('orders:' || tests.id('shop_a'), 'changed', true, '{}'::jsonb) $$,
      'a change sends a private message without any details'),
    is(tests.who_listens('orders:' || tests.id('shop_a')), 'handler_a manager_a owner_a',
      'only people with orders.view in this shop get it'),
    is(tests.who_listens('something else'), '', 'and nobody can listen to anything else'))
end;

select * from finish();
rollback;
