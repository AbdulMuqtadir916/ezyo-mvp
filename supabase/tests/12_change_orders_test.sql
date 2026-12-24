-- Issue #21: a shop takes items out of an order, moves it on until it is delivered, or
-- cancels it.
begin;
\ir fixtures.psql
select plan(71);

create function tests.remove(name text, items text[], also_out_of_stock boolean default false,
  weights text default '{}') returns text language sql as $$
  select tests.outcome(format('select public.remove_items(%L, %L, %L, %L)', tests.id(name),
    (select array_agg(tests.id(item)) from unnest(items) item), also_out_of_stock, weights))
$$;
create function tests.move_on(name text, status text, paid_with text default null) returns text
language sql as $$
  select tests.outcome(format('select public.set_order_status(%L, %L, %L)', tests.id(name), status, paid_with))
$$;
create function tests.cancel(name text, reason text) returns text language sql as $$
  select tests.outcome(format('select public.cancel_order(%L, %L)', tests.id(name), reason))
$$;
-- The status and the money of an order, in one line.
create function tests.order_now(name text) returns text language sql stable security definer as $$
  select format('%s %s + %s = %s', o.status, o.items_total, o.delivery_fee, o.grand_total)
  from public."order" o where o.id = tests.id(name)
$$;
create function tests.set_status(name text, status public.order_status) returns void
language sql security definer as $$
  update public."order" o
  set status = set_status.status,
    payment_method_recorded = case when set_status.status = 'delivered' then 'cash'::public.payment_method end,
    reject_reason = case when set_status.status = 'rejected' then 'Too busy' end,
    cancelled_by = case when set_status.status = 'cancelled' then 'customer'::public.order_canceller end,
    confirm_deadline = case when set_status.status = 'awaiting_customer' then now() end
  where o.id = tests.id(name)
$$;
-- What is out of stock in shop A: products, and sizes with their label.
create function tests.out_of_stock() returns text language sql stable security definer as $$
  select string_agg(name, ', ' order by name) from (
    select n.name from public.catalog_node n join public.product_details d on d.node_id = n.id
    where n.shop_id = tests.id('shop_a') and not d.in_stock
    union all
    select n.name || ' by weight' from public.catalog_node n join public.weight_config w on w.product_node_id = n.id
    where n.shop_id = tests.id('shop_a') and not w.in_stock
    union all
    select n.name || ' ' || v.label from public.catalog_node n join public.size_variant v on v.product_node_id = n.id
    where n.shop_id = tests.id('shop_a') and not v.in_stock
  ) gone
$$;

-- An order in shop A with a line of each kind, and one whose product is gone.
insert into public.catalog_node (id, shop_id, node_type, name, depth, sort_order) values
  (tests.id('shirt'), tests.id('shop_a'), 'product', 'Shirt', 1, 3),
  (tests.id('eggs'), tests.id('shop_a'), 'product', 'Eggs', 1, 4);
insert into public.product_details (node_id, unit, variant_mode, selling_price) values
  (tests.id('shirt'), 'piece', 'size', null), (tests.id('eggs'), 'dozen', 'none', 4000);
insert into public.size_variant (id, product_node_id, size_template_id, label, mrp, selling_price) values
  (tests.id('shirt_small'), tests.id('shirt'), tests.id('list_a'), 'Small', 30000, 30000),
  (tests.id('shirt_big'), tests.id('shirt'), tests.id('list_a'), 'Big', 30000, 30000);
insert into public."order" (id, idempotency_key, shop_id, customer_id, items_total, delivery_fee,
    grand_total, payment_method, delivery_address_snapshot, accept_deadline) values
  (tests.id('big'), tests.id('big'), tests.id('shop_a'), tests.id('customer_1'), 49000, 2000, 51000,
    'upi', '{}', now() + interval '15 minutes');
insert into public.order_item (id, order_id, node_id, size_variant_id, name_snapshot, quantity,
    ordered_weight, unit_price, line_total) values
  (tests.id('apples_line'), tests.id('big'), tests.id('apples'), null, 'Apples', null, 0.75, 12000, 9000),
  (tests.id('shirt_line'), tests.id('big'), tests.id('shirt'), tests.id('shirt_small'), 'Shirt, Small', 1, null, 30000, 30000),
  (tests.id('eggs_line'), tests.id('big'), tests.id('eggs'), null, 'Eggs', 2, null, 4000, 8000),
  (tests.id('gone_line'), tests.id('big'), null, null, 'Old jam', 1, null, 2000, 2000);

-- Who may do it -----------------------------------------------------------------

select is(tests.who_can(format('select public.remove_items(%L, array[%L]::uuid[])', tests.id('big'), tests.id('eggs_line'))),
  'handler_a manager_a owner_a', 'only people with orders.accept in this shop take items out');
select tests.set_status('order_1', 'accepted');
select is(tests.who_can(format('select public.set_order_status(%L, ''preparing'')', tests.id('order_1'))),
  'handler_a manager_a owner_a', 'only people with orders.update move an order on');
select is(tests.who_can(format('select public.cancel_order(%L, ''Too busy'')', tests.id('order_1'))),
  'handler_a manager_a owner_a', 'or cancel it');
select is(array(
    select p.proname::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname in ('remove_items', 'set_order_status', 'cancel_order')
      and has_function_privilege('anon', p.oid, 'execute')
  ), '{}', 'nobody does it without a login');

-- Someone who may accept, but not move an order on, and the other way round.
update public.staff_member set permissions = '{"orders.view": true, "orders.accept": true}'
where id = tests.id('no_boxes_a');
select tests.login('no_boxes_a');
select is(tests.move_on('order_1', 'preparing'), '403 You do not have permission to do this.',
  'orders.accept is not enough to move an order on');
select is(tests.cancel('order_1', 'Too busy'), '403 You do not have permission to do this.', 'or to cancel it');
select tests.logout();
update public.staff_member set permissions = '{"orders.view": true, "orders.update": true}'
where id = tests.id('no_boxes_a');
select tests.login('no_boxes_a');
select is(tests.remove('big', '{eggs_line}'), '403 You do not have permission to do this.',
  'orders.update is not enough to take items out');
select tests.login('handler_a');
select is(tests.cancel('nothing', 'Too busy'), '404 This order no longer exists.', 'an order that does not exist');

-- Taking items out ---------------------------------------------------------------

select is(tests.remove('big', null), '422 items Choose at least one item.', 'nothing chosen');
select is(tests.remove('big', '{eggs_line,item_2}'), '404 This item is no longer in the order.',
  'a line of another order');
select is(tests.remove('big', '{apples_line,shirt_line,eggs_line,gone_line}'),
  '422 items That is every item. Reject the order instead.', 'every item');
select is(tests.remove('big', '{eggs_line}', true), '403 You do not have permission to do this.',
  'changing the stock needs stock.edit');
select is(tests.remove('big', '{eggs_line}', false, jsonb_build_object(tests.id('apples_line'), 0.9)::text),
  '422 weight Apples has to weigh between 0.675 and 0.825.', 'a wrong weight');
select is(tests.order_now('big'), 'new 49000 + 2000 = 51000', 'after all of that, nothing has changed');

select tests.logout();
update public.app_setting set value = '7' where key = 'customer_confirm_timeout_min';
select tests.login('manager_a');
select is(
  tests.remove('big', '{shirt_line,eggs_line,gone_line}', true,
    jsonb_build_object(tests.id('apples_line'), 0.8, tests.id('eggs_line'), 1)::text),
  '404 This item is no longer in the order.', 'eggs have no weight');
select is(
  tests.remove('big', '{shirt_line,eggs_line,gone_line}', true, jsonb_build_object(tests.id('apples_line'), 0.8)::text),
  'done', 'three items at once, with a weight for the one that stays');
select is(tests.order_now('big'), 'awaiting_customer 9600 + 2000 = 11600',
  'the customer has to confirm the new total, with the same delivery fee');
select is(tests.out_of_stock(), 'Eggs, Shirt Small', 'only what was taken out is out of stock, for a size only that size');
select tests.logout();
select is((select confirm_deadline - now() from public."order" where id = tests.id('big')), interval '7 minutes',
  'the time to confirm comes from app_setting');
select results_eq(
  $$ select name_snapshot, removed_by_seller, line_total from public.order_item
     where order_id = tests.id('big') order by name_snapshot $$,
  $$ values ('Apples', false, 9600), ('Eggs', true, 8000), ('Old jam', true, 2000), ('Shirt, Small', true, 30000) $$,
  'the lines stay in the order, marked as removed');
select results_eq(
  $$ select from_status::text, to_status::text, actor_id from public.order_event
     where order_id = tests.id('big') and from_status is not null $$,
  $$ values ('new', 'awaiting_customer', tests.id('manager_a')) $$, 'the history has it');
select is(
  (select count(*) from public.activity_log where actor_id = tests.id('manager_a') and entity = 'order_item'
     and after ->> 'removed_by_seller' = 'true'), 3::bigint, 'the log has every line');
select is(
  (select count(*) from public.activity_log where actor_id = tests.id('manager_a') and entity = 'order'
     and before ->> 'status' = 'new' and after ->> 'status' = 'awaiting_customer'), 1::bigint, 'and the order');

select tests.login('manager_a');
select is(
  tests.remove('big', '{gone_line,eggs_line,shirt_line}', true, jsonb_build_object(tests.id('apples_line'), 0.8)::text),
  'done', 'the same answer again is fine');
select is(
  tests.remove('big', '{gone_line,eggs_line,shirt_line}', true, jsonb_build_object(tests.id('apples_line'), 0.7)::text),
  '422 status This order is waiting for the customer.', 'with another weight it is not');
select is(tests.remove('big', '{gone_line,eggs_line,shirt_line}', false),
  '422 status This order is waiting for the customer.', 'nor when the stock should have stayed as it was');
select is(tests.remove('big', '{eggs_line}', true), '422 status This order is waiting for the customer.',
  'nor with other items');
select is(tests.remove('big', '{gone_line,eggs_line,shirt_line,item_2}', true),
  '404 This item is no longer in the order.', 'nor with a line of another order on top');
select is(tests.order_now('big'), 'awaiting_customer 9600 + 2000 = 11600', 'none of it changes the order');
select tests.logout();
select is((select count(*) from public.order_event where order_id = tests.id('big')), 2::bigint,
  'the history has it once');
select tests.login('handler_a');
select is(tests.move_on('big', 'preparing'), '422 status This order is waiting for the customer.',
  'nobody starts before the customer has answered');
select is(tests.cancel('big', 'Too busy'), '422 status This order is waiting for the customer.', 'or cancels');

-- By weight, and without touching the stock.
select tests.set_status('order_1', 'new');
select is(tests.remove('order_1', '{item_1}'), '422 items That is every item. Reject the order instead.',
  'the only item of an order');
select tests.logout();
insert into public.order_item (id, order_id, node_id, name_snapshot, ordered_weight, unit_price, line_total) values
  (tests.id('plums_line'), tests.id('order_1'), tests.id('plums'), 'Plums', 1, 20000, 20000);
select tests.login('manager_a');
select is(tests.remove('order_1', '{plums_line}'), 'done', 'without marking it');
select is(tests.remove('order_1', '{plums_line}'), 'done', 'twice is fine');
select is(tests.remove('order_1', '{plums_line}', true), '422 status This order is waiting for the customer.',
  'marking it the second time is another answer');
select is(tests.out_of_stock(), 'Eggs, Shirt Small', 'the stock stays as it was');
select tests.logout();
delete from public.activity_log;
select tests.set_status('order_1', 'new');
update public.order_item set removed_by_seller = false where id = tests.id('plums_line');
select tests.login('manager_a');
select is(tests.remove('order_1', '{plums_line}', true), 'done', 'something sold by weight');
select is(tests.out_of_stock(), 'Eggs, Plums, Plums by weight, Shirt Small', 'is out of stock everywhere');

-- On the way to the customer ---------------------------------------------------------

select tests.login('handler_a');
select tests.set_status('big', 'new');
select is(tests.move_on('big', 'preparing'), '422 status This order is not accepted yet.', 'accept it first');
select is(tests.cancel('big', 'Too busy'), '422 status This order is not accepted yet.', 'a new order is rejected, not cancelled');
select tests.set_status('big', 'accepted');
select is(tests.move_on('big', 'accepted'), '422 status Choose Preparing, Out for delivery or Delivered.',
  'accepting has its own function');
select is(tests.move_on('big', 'cancelled'), '422 status Choose Preparing, Out for delivery or Delivered.',
  'and so has cancelling');
select is(tests.move_on('big', null), '422 status Choose Preparing, Out for delivery or Delivered.', 'no status');
select is(tests.move_on('big', 'delivered', 'cash'), '422 status This order is not out for delivery yet.',
  'nothing is delivered from the shop');
select is(tests.move_on('big', 'preparing'), 'done', 'Accepted to Preparing');
select is(tests.move_on('big', 'preparing'), 'done', 'a second tap is fine');
select is(tests.move_on('big', 'out_for_delivery'), 'done', 'to Out for delivery');
select is(tests.move_on('big', 'preparing'), '422 status This order is already out for delivery.', 'there is no way back');
select is(tests.cancel('big', 'Too busy'), '422 status This order is already out for delivery.', 'and no cancelling');
select is(tests.move_on('big', 'delivered'), '422 payment Choose how the customer paid.',
  'Delivered needs a payment method');
select is(tests.order_now('big'), 'out_for_delivery 9600 + 2000 = 11600', 'without one it stays as it was');
select is(tests.move_on('big', 'delivered', 'cash'), 'done', 'to Delivered');
select is((select payment_method || ' ' || payment_method_recorded from public."order" where id = tests.id('big')),
  'upi cash', 'what was paid with is kept next to what the customer had chosen');
select is(tests.move_on('big', 'delivered', 'cash'), 'done', 'the same again is fine');
select is(tests.move_on('big', 'delivered', 'upi'), '422 status This order is already delivered.',
  'another payment method is not');
select is(tests.cancel('big', 'Too busy'), '422 status This order is already delivered.', 'nor is cancelling it');

select tests.set_status('order_1', 'accepted');
select is(tests.move_on('order_1', 'out_for_delivery', 'cash'), 'done', 'Preparing can be skipped');
select is((select payment_method_recorded from public."order" where id = tests.id('order_1')), null,
  'before the delivery nothing is paid');

select tests.logout();
select results_eq(
  $$ select from_status::text, to_status::text from public.order_event
     where order_id = tests.id('big') and actor_id = tests.id('handler_a') and to_status not in ('new', 'accepted')
     order by order_event.to_status $$,
  $$ values ('accepted', 'preparing'), ('preparing', 'out_for_delivery'), ('out_for_delivery', 'delivered') $$,
  'the history has every step once');
select results_eq(
  $$ select l.after ->> 'status', l.actor_id, l.shop_id from public.activity_log l
     where l.entity_id = tests.id('big') and l.after ->> 'status' <> l.before ->> 'status'
       and l.after ->> 'status' not in ('new', 'accepted')
     order by (l.after ->> 'status')::public.order_status $$,
  $$ values ('preparing', tests.id('handler_a'), tests.id('shop_a')),
    ('out_for_delivery', tests.id('handler_a'), tests.id('shop_a')),
    ('delivered', tests.id('handler_a'), tests.id('shop_a')) $$, 'and so has the log');

-- Cancelling ----------------------------------------------------------------------------

select tests.login('handler_a');
select tests.set_status('order_1', 'accepted');
select is(tests.cancel('order_1', null), '422 reason Choose a reason.', 'no reason is refused');
select is(tests.cancel('order_1', '  '), '422 reason Choose a reason.', 'an empty reason is refused');
select is(tests.cancel('order_1', ' Out of stock '), 'done', 'from Accepted, with a reason');
select is((select concat_ws(' ', status, cancelled_by, cancel_reason) from public."order" where id = tests.id('order_1')),
  'cancelled staff Out of stock', 'it says who and why');
select is(tests.cancel('order_1', 'Out of stock'), 'done', 'the same again is fine');
select is(tests.cancel('order_1', 'Too busy'), '422 status This order was cancelled.', 'another reason is not');
select is(tests.move_on('order_1', 'preparing'), '422 status This order was cancelled.', 'nor is going on with it');
select tests.set_status('big', 'preparing');
select is(tests.cancel('big', 'Shop closed'), 'done', 'from Preparing');
select tests.set_status('big', 'cancelled');
select is(tests.cancel('big', 'Shop closed'), '422 status This order was cancelled.',
  'an order that the customer cancelled stays theirs');
select tests.logout();
select ok(exists(
  select from public.order_event where order_id = tests.id('big') and from_status = 'preparing'
    and to_status = 'cancelled' and actor_id = tests.id('handler_a')), 'the history has it');

select * from finish();
rollback;
