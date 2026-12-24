-- Issue #28: the numbers of a shop, checked against orders placed around midnight and Monday.
begin;
\ir fixtures.psql
select plan(17);

-- Wednesday 23 December 2026, noon in India.
create function tests.numbers(shop text default 'shop_a', at timestamptz default '2026-12-23 12:00+05:30')
returns jsonb language sql as $$ select private.shop_numbers(tests.id(shop), at) $$;

create function tests.order_at(
  name text, placed_at timestamptz, status public.order_status, total int, answered_after interval default null,
  answer public.order_status default 'accepted', reject_reason text default null,
  cancel_reason text default null, cancelled_by public.order_canceller default null, shop text default 'shop_a'
) returns void language sql as $$
  insert into public."order" (id, idempotency_key, shop_id, customer_id, status, items_total, delivery_fee,
      grand_total, payment_method, payment_method_recorded, delivery_address_snapshot, created_at,
      accept_deadline, confirm_deadline, reject_reason, cancel_reason, cancelled_by)
    values (tests.id(name), tests.id(name), tests.id(shop), tests.id('customer_1'), status, total - 2000, 2000,
      total, 'cash', case when status = 'delivered' then 'cash'::public.payment_method end, '{}', placed_at,
      placed_at + interval '15 minutes', placed_at + interval '25 minutes', reject_reason, cancel_reason, cancelled_by);
  insert into public.order_event (order_id, from_status, to_status, created_at)
    select tests.id(name), 'new', answer, placed_at + answered_after where answered_after is not null;
$$;

update public."order" set created_at = '2026-01-01';
select is(tests.numbers(), '{
  "today": {"orders": 0, "delivered": 0, "delivered_value": 0, "accepted": 0, "seconds_to_accept": null, "ended": []},
  "week": {"orders": 0, "delivered": 0, "delivered_value": 0, "accepted": 0, "seconds_to_accept": null, "ended": []}
}'::jsonb, 'a shop without orders has zeros, and no time');

-- Today
select tests.order_at('midnight', '2026-12-23 00:00+05:30', 'delivered', 23000, '2 minutes');
select tests.order_at('morning', '2026-12-23 09:00+05:30', 'delivered', 12050, '5 minutes', 'awaiting_customer');
select tests.order_at('now', '2026-12-23 12:00+05:30', 'new', 5000);
select tests.order_at('on_the_way', '2026-12-23 11:00+05:30', 'out_for_delivery', 9000, '30 seconds');
select tests.order_at('no_stock_1', '2026-12-23 10:00+05:30', 'rejected', 7000, null, null, 'Out of stock');
select tests.order_at('no_stock_2', '2026-12-23 10:05+05:30', 'rejected', 7000, null, null, 'Out of stock');
select tests.order_at('late', '2026-12-23 10:10+05:30', 'cancelled', 7000, null, null, null, 'No answer from the shop', 'system');
select tests.order_at('changed_mind', '2026-12-23 10:15+05:30', 'cancelled', 7000, '1 minute', 'accepted', null, null, 'customer');
-- Earlier this week, and before it
select tests.order_at('too_dear', '2026-12-22 10:00+05:30', 'cancelled', 7000, null, null, null, 'Too dear', 'customer');
select tests.order_at('yesterday', '2026-12-22 23:59:59+05:30', 'delivered', 10000, '10 minutes');
select tests.order_at('monday', '2026-12-21 00:00+05:30', 'cancelled', 10000, '4 minutes', 'accepted', null, 'Nobody could deliver', 'staff');
select tests.order_at('sunday', '2026-12-20 23:59:59+05:30', 'delivered', 99900, '14 minutes');
-- Not of this shop, or not yet
select tests.order_at('other_shop', '2026-12-23 09:00+05:30', 'delivered', 88800, '14 minutes', shop => 'shop_b');
select tests.order_at('later', '2026-12-23 12:00:01+05:30', 'new', 77700);

create temp table n as select tests.numbers() as now;
select is((select now #>> '{today,orders}' from n), '8', 'today is from midnight in India');
select is((select now #>> '{week,orders}' from n), '11', 'the week is from Monday');
select is((select now #>> '{today,delivered}' from n), '2', 'only what is delivered');
select is((select now #>> '{today,delivered_value}' from n), '35050', 'counts for the value, with the delivery fee');
select is((select now #>> '{week,delivered_value}' from n), '45050', 'by the day an order was placed');
select is((select now #>> '{today,accepted}' from n), '4', 'answered by the shop, whatever came after');
select is((select now #>> '{today,seconds_to_accept}' from n), '128',
  'the average of 120, 300, 30 and 60 seconds: removing an item is an answer too');
select is((select now #>> '{week,seconds_to_accept}' from n), '225', 'and of 600 and 240 more');
select is((select now #> '{today,ended}' from n), '[
  {"status": "rejected", "cancelled_by": null, "reason": "Out of stock", "orders": 2},
  {"status": "cancelled", "cancelled_by": "system", "reason": "No answer from the shop", "orders": 1},
  {"status": "cancelled", "cancelled_by": "customer", "reason": null, "orders": 1}
]'::jsonb, 'why orders did not make it, the most frequent first');
select is((select jsonb_array_length(now #> '{week,ended}') from n), 4,
  'this week there is one more reason, and all customers who cancelled are one');
select is(tests.numbers(at => '2026-12-24 00:00+05:30') #>> '{today,orders}', '0', 'at midnight the day starts again');
select is(tests.numbers(at => '2026-12-28 00:00+05:30') #>> '{week,orders}', '0', 'and on Monday the week');

-- The same as counted directly
select results_eq(
  $$ select (now #>> '{week,orders}')::bigint, (now #>> '{week,delivered_value}')::bigint from n $$,
  $$ select count(*), sum(o.grand_total) filter (where o.status = 'delivered') from public."order" o
     where o.shop_id = tests.id('shop_a')
       and o.created_at between '2026-12-21 00:00+05:30' and '2026-12-23 12:00+05:30' $$,
  'the numbers match the orders');

-- Who
select is(tests.who_can($$ select public.shop_numbers(tests.id('shop_a')) $$), 'admin owner_a', 'only the owner sees them, and the Super Admin');
select tests.login('manager_a');
select is(tests.outcome($$ select public.shop_numbers(tests.id('shop_a')) $$),
  '403 You do not have permission to do this.', 'staff get a 403, also with every box ticked');
select tests.logout();
select ok(not has_function_privilege('anon', 'public.shop_numbers(uuid)', 'execute'), 'nobody without a login');

select * from finish();
rollback;
