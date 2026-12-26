-- Issue #85: the customer collects the order from the shop.
begin;
\ir fixtures.psql
select plan(61);

-- Shop A is open all day and sells eggs for ₹70. Its minimum is ₹100 and delivery is ₹20.
update public.shop set delivery_radius_km = 5, min_order_value = 10000, delivery_fee = 2000,
  address = '9 Shop Street', accepted_payment_methods = '{cash,upi}', upi_id = 'a@example',
  opening_hours = (
    select jsonb_object_agg(d, '[["00:00", "12:00"], ["12:00", "00:00"]]'::jsonb)
    from unnest('{mon,tue,wed,thu,fri,sat,sun}'::text[]) d
  )
where id = tests.id('shop_a');
update public.subscription set status = 'active', paid_until = (now() at time zone 'Asia/Kolkata')::date;
insert into public.catalog_node (id, shop_id, parent_id, node_type, name, depth, sort_order) values
  (tests.id('eggs'), tests.id('shop_a'), null, 'product', 'Eggs', 1, 3);
insert into public.product_details (node_id, unit, variant_mode, selling_price) values
  (tests.id('eggs'), 'dozen', 'none', 7000);
insert into public.customer_address (id, user_id, label, address, lat, lng) values
  (tests.id('far'), tests.id('customer_1'), 'Far', '3 Test Road', 17.45, 78.4);

create function tests.eggs(amount int) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('product_id', tests.id('eggs'), 'size_id', null, 'amount', amount))
$$;
create function tests.quote(kind text, amount int default 2, address text default 'address_1') returns text
language sql as $$
  select concat_ws(' ', q ->> 'items_total', '+', q ->> 'delivery_fee', '=', q ->> 'grand_total', q ->> 'blocked_by')
  from public.quote_order(tests.id('shop_a'), tests.id(address), tests.eggs(amount), kind::public.order_fulfilment) q
$$;
create function tests.place(key text, seen bigint, kind text default 'pickup', amount int default 2,
  address text default 'address_1', method text default 'cash') returns text language sql as $$
  select tests.outcome(format('select public.place_order(%L, %L, %L, %L, %L, %s, %L)', tests.id(key),
    tests.id('shop_a'), tests.id(address), tests.eggs(amount), method, seen, kind))
$$;
create function tests.the(key text) returns uuid language sql stable security definer as $$
  select o.id from public."order" o where o.idempotency_key = tests.id(key)
$$;
create function tests.move_on(key text, status text, paid_with text default null) returns text language sql as $$
  select tests.outcome(format('select public.set_order_status(%L, %L, %L)', tests.the(key), status, paid_with))
$$;
create function tests.collect(key text) returns text language sql as $$
  select tests.outcome(format('select public.pick_up_my_order(%L)', tests.the(key)))
$$;
create function tests.order_now(key text) returns text language sql stable security definer as $$
  select concat_ws(' ', o.fulfilment, o.status, o.payment_method, o.payment_method_recorded, o.cancel_reason)
  from public."order" o where o.idempotency_key = tests.id(key)
$$;
create function tests.events(key text, step text) returns bigint language sql stable security definer as $$
  select count(*) from public.order_event e where e.order_id = tests.the(key) and e.to_status::text = step
$$;
grant execute on all functions in schema tests to authenticated;

-- What it costs ------------------------------------------------------------------------

select tests.login('customer_1');
select is(tests.quote('pickup'), '14000 + 0 = 14000', 'a pickup has no delivery fee');
select is(tests.quote('delivery'), '14000 + 2000 = 16000', 'a delivery has');
select is(public.quote_order(tests.id('shop_a'), tests.id('address_1'), tests.eggs(2)) ->> 'grand_total', '16000',
  'without a choice it is a delivery');
select is(tests.quote('pickup', 1), '7000 + 0 = 7000 minimum', 'the minimum counts for a pickup too');
select is(tests.quote('pickup', 2, 'far'), '14000 + 0 = 14000 address', 'and so does the radius');
select is(
  (select concat_ws(' ', q ->> 'shop_address', q ->> 'shop_lat', q ->> 'shop_lng')
   from public.quote_order(tests.id('shop_a'), tests.id('address_1'), tests.eggs(2), 'pickup') q),
  (select concat_ws(' ', s.address, s.lat, s.lng) from public.shop s where s.id = tests.id('shop_a')),
  'the customer sees where the shop is');

-- Placing it ---------------------------------------------------------------------------

select is(tests.place('p1', 16000), '422 total The total has changed. Check it and order again.',
  'nobody pays for a delivery that does not happen');
select is(tests.place('p1', 7000, amount => 1), '422 minimum This is below the minimum order of the shop.', 'below the minimum');
select is(tests.place('p1', 14000, address => 'far'), '422 address Shop A does not take orders from this address right now.',
  'outside the radius');
select is(tests.place('p1', 14000, method => 'upi'), 'done', 'a pickup order is placed');
select is(tests.place('p1', 14000, method => 'upi'), 'done', 'a second tap is fine');
select is((select count(*) from public."order" where idempotency_key = tests.id('p1')), 1::bigint, 'and makes no second order');
select is(tests.order_now('p1'), 'pickup new upi', 'it is a pickup');
select results_eq(
  $$ select items_total, delivery_fee, grand_total from public."order" where id = tests.the('p1') $$,
  $$ values (14000, 0, 14000) $$, 'without a fee in the total');
select is((select delivery_address_snapshot from public."order" where id = tests.the('p1')), null,
  'the shop does not get the address of the customer');
select is(tests.place('d1', 16000, 'delivery'), 'done', 'a delivery order is placed');
select is(tests.order_now('d1'), 'delivery new cash', 'it is a delivery');
select is((select delivery_address_snapshot ->> 'address' from public."order" where id = tests.the('d1')), '1 Test Road',
  'with the address');
select is(
  tests.outcome(format('select public.place_order(%L, %L, %L, %L, %L, 16000)', tests.id('old_app'),
    tests.id('shop_a'), tests.id('address_1'), tests.eggs(2), 'cash')),
  'done', 'an app that does not know pickup can still order');
select is(tests.order_now('old_app'), 'delivery new cash', 'and gets a delivery');

-- The steps of the shop ----------------------------------------------------------------

select is(tests.collect('p1'), '422 status This order is not accepted yet.', 'nothing to collect yet');
select tests.logout();
select tests.login('handler_a');
select is(tests.move_on('p1', 'ready_for_pickup'), '422 status This order is not accepted yet.', 'accept it first');
select lives_ok($$ select public.accept_order(tests.the('p1')) $$, 'the shop accepts it as usual');
select is(tests.move_on('p1', 'out_for_delivery'), '422 status Choose Preparing, Ready for pickup or Picked up.',
  'a pickup is never out for delivery');
select is(tests.move_on('p1', 'delivered', 'cash'), '422 status Choose Preparing, Ready for pickup or Picked up.',
  'or delivered');
select is(tests.move_on('p1', 'picked_up', 'cash'), '422 status This order is not ready for pickup yet.', 'it has to be ready first');
select is(tests.move_on('p1', 'preparing'), 'done', 'to Preparing');
select tests.logout();
select tests.login('customer_1');
select is(tests.collect('p1'), '422 status This order is not ready for pickup yet.', 'the customer waits until it is ready');
select tests.logout();
select tests.login('handler_a');
select is(tests.move_on('p1', 'ready_for_pickup'), 'done', 'to Ready for pickup');
select is(tests.move_on('p1', 'ready_for_pickup'), 'done', 'a second tap is fine');
select is(tests.events('p1', 'ready_for_pickup'), 1::bigint, 'and is one step in the history');
select is(tests.move_on('p1', 'preparing'), '422 status This order is already ready for pickup.', 'there is no way back');
select is(tests.move_on('p1', 'picked_up'), '422 payment Choose how the customer paid.', 'the shop says how the customer paid');

select lives_ok($$ select public.accept_order(tests.the('d1')) $$, 'a delivery is accepted');
select is(tests.move_on('d1', 'ready_for_pickup'), '422 status Choose Preparing, Out for delivery or Delivered.',
  'a delivery is never ready for pickup');
select is(tests.move_on('d1', 'picked_up', 'cash'), '422 status Choose Preparing, Out for delivery or Delivered.', 'or picked up');
select tests.logout();

-- Who may mark it ---------------------------------------------------------------------

select tests.login('customer_2');
select is(tests.collect('p1'), '404 This order no longer exists.', 'not another customer');
select tests.logout();
select tests.login('handler_a');
select is(tests.collect('p1'), '404 This order no longer exists.', 'not the shop as the customer');
select tests.logout();
select tests.login('catalogue_a');
select is(tests.move_on('p1', 'picked_up', 'cash'), '403 You do not have permission to do this.', 'not staff without the tick box');
select tests.logout();
select tests.login('customer_1');
select is(tests.move_on('p1', 'picked_up', 'cash'), '403 You do not have permission to do this.', 'not the customer as the shop');
select is(tests.collect('d1'), '422 status This order is already accepted.', 'a delivery cannot be collected');

-- Picked up, by the customer ------------------------------------------------------------

select is(tests.collect('p1'), 'done', 'the customer marks it');
select is(tests.order_now('p1'), 'pickup picked_up upi upi', 'paid as chosen at checkout');
select is(tests.collect('p1'), 'done', 'a second tap is fine');
select is(tests.events('p1', 'picked_up'), 1::bigint, 'and changes nothing');
select tests.logout();
select is(
  (select public.push_for_event(e.id) ->> 'by_customer' from public.order_event e
   where e.order_id = tests.the('p1') and e.to_status = 'picked_up'), 'true', 'the alert knows who did it');
select tests.login('handler_a');
select is(tests.move_on('p1', 'picked_up', 'cash'), 'done', 'the shop corrects how it was paid');
select is(tests.order_now('p1'), 'pickup picked_up upi cash', 'and that is kept');
select is(tests.events('p1', 'picked_up'), 1::bigint, 'without another step, so without another alert');
select is(tests.outcome(format('select public.cancel_order(%L, %L)', tests.the('p1'), 'Too busy')),
  '422 status This order is already picked up.', 'it cannot be cancelled any more');
select tests.logout();
select is(private.has_open_orders(tests.id('eggs')), true, 'the other orders for eggs are open');
update public."order" set status = 'cancelled', cancelled_by = 'customer'
  where idempotency_key in (tests.id('d1'), tests.id('old_app'));
select is(private.has_open_orders(tests.id('eggs')), false, 'one that is picked up is not');
select results_eq(
  $$ select n #>> '{today,delivered}', n #>> '{today,delivered_value}' from private.shop_numbers(tests.id('shop_a')) n $$,
  $$ values ('1', '14000') $$, 'the dashboard counts it as completed');

-- Picked up, by the shop, and never collected ------------------------------------------

select tests.login('customer_1');
select tests.place('p2', 14000);
select tests.place('p3', 14000);
select tests.logout();
select tests.login('handler_a');
select public.accept_order(tests.the('p2')), public.accept_order(tests.the('p3'));
select is(tests.move_on('p2', 'ready_for_pickup'), 'done', 'Preparing can be skipped');
select is(tests.move_on('p2', 'picked_up', 'upi'), 'done', 'the shop marks it');
select is(tests.order_now('p2'), 'pickup picked_up cash upi', 'with how the customer paid');
select tests.move_on('p3', 'ready_for_pickup');
select is(tests.outcome(format('select public.cancel_order(%L, %L)', tests.the('p3'), 'Not collected')), 'done',
  'an order that nobody collects can be cancelled');
select is(tests.order_now('p3'), 'pickup cancelled cash Not collected', 'with a reason');
select tests.logout();
select tests.login('customer_1');
select is(tests.collect('p2'), 'done', 'the customer taps after the shop did');
select is(tests.order_now('p2'), 'pickup picked_up cash upi', 'and what the shop recorded stays');
select tests.logout();

-- The table refuses what cannot be ------------------------------------------------------

select throws_ok($$ update public."order" set status = 'delivered' where id = tests.the('p2') $$, '23514', null,
  'the steps of the other kind');

select * from finish();
rollback;
