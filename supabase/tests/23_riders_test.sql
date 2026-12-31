-- Issue #86: booking a rider for an order, and what the news about the ride does.
begin;
\ir fixtures.psql
select plan(116);

-- Three orders in shop A that a rider could take.
insert into public."order" (id, idempotency_key, shop_id, customer_id, items_total, delivery_fee,
    grand_total, payment_method, delivery_address_snapshot, accept_deadline)
  select tests.id(name), tests.id(name), tests.id('shop_a'), tests.id('customer_1'), 12000, 2000, 14000, 'upi',
    '{"label": "Home", "address": "1 Test Road", "landmark": "Blue gate", "lat": 17.41, "lng": 78.42}', now()
  from unnest('{ride_1,ride_2,ride_3}'::text[]) name;
update public."order" set status = 'accepted'
where id in (tests.id('ride_1'), tests.id('ride_2'), tests.id('ride_3'), tests.id('order_1'));

create function tests.trip(name text) returns text language sql as $$
  select tests.outcome(format('select public.rider_trip(%L)', tests.id(name)))
$$;
-- The shop confirms the total of this moment as paid, or another one.
create function tests.request(name text, weight integer default 5, partner text default 'borzo',
  customer_pays boolean default false, paid integer default null) returns text language sql as $$
  select tests.outcome(format('select public.request_rider(%L, %L, %L, %s, 8427, %L, %s)',
    tests.id(name), tests.id('handler_a'), partner, weight, customer_pays,
    coalesce(request.paid, o.grand_total - case when customer_pays then o.delivery_fee else 0 end)))
  from public."order" o where o.id = tests.id(name)
$$;
create function tests.booking(name text) returns public.rider_booking language sql stable as $$
  select b from public.rider_booking b where b.order_id = tests.id(name)
  order by b.finished_at is null desc, b.created_at desc limit 1
$$;
-- The partner says something new about the ride of an order, a second after the last time.
create function tests.news(name text, status text, fee integer default 8427, rider text default null,
  later interval default '1 second') returns void language sql as $$
  select public.save_ride(b.id, coalesce(b.asked_at, now()) + later, 'ref of ' || name,
    news.status::public.rider_status, case when news.status <> 'cancelled' then news.fee end, rider, '+91888000000' || length(rider), 'https://track.example/' || name)
  from tests.booking(name) b
$$;
create function tests.now(name text) returns text language sql stable as $$
  select concat_ws(' ', o.status, '/', b.status, b.rider_name, case when b.finished_at is not null then b.fee end,
    case when b.cancel_asked_at is not null then 'cancel asked' end)
  from public."order" o, tests.booking(name) b where o.id = tests.id(name)
$$;

-- Who may do it, and when -----------------------------------------------------

select is(tests.trip('ride_1'), '403 You do not have permission to do this.', 'nobody books without a login');
select tests.login('owner_a');
select is(tests.trip('ride_1'), '422 riders Your shop can''t book riders yet.', 'riders are off at first');
select tests.logout();
select is(tests.who_can(format('update public.shop set can_book_riders = true where id = %L', tests.id('shop_a'))),
  'admin', 'only the Super Admin switches them on');
update public.shop set can_book_riders = true;

select is((select jsonb_object_agg(key, value) from public.app_setting where key like 'riders_%'),
  '{"riders_borzo": "off", "riders_quick": "off"}', 'every delivery partner is off at first');
select tests.login('owner_a');
select is(tests.trip('ride_1'), '422 riders Your shop can''t book riders yet.', 'and without one, no shop can book');
select is((select public.has_riders(s) from public.shop s where s.id = tests.id('shop_a')), false, 'which the app can see');
select tests.logout();
select throws_ok($$ update public.app_setting set value = 'yes' where key = 'riders_quick' $$, '23514', null,
  'a partner is on or off');
update public.app_setting set value = 'on' where key = 'riders_borzo';
select tests.login('owner_a');
select is((select public.has_riders(s) from public.shop s where s.id = tests.id('shop_a')), true, 'with one that is on, it can');
select tests.logout();

select is(tests.who_can(format('select public.rider_trip(%L)', tests.id('ride_1'))),
  'handler_a manager_a owner_a', 'people with orders.update in this shop can');
select is(tests.who_can(format('select public.cancel_rider(%L)', tests.id('ride_1'))),
  'handler_a manager_a owner_a', 'and they can cancel');
select is(tests.who_can(format('select public.request_rider(%L, %L, ''borzo'', 5, 1, false, 14000)', tests.id('ride_1'), tests.id('owner_a'))),
  '', 'nobody saves a price from the browser');
select is(tests.who_can(format('select public.save_ride(%L, now(), null, ''delivered'')', tests.id('ride_1'))),
  '', 'or says how the ride goes');
select is(tests.who_can($$ select count(*) from public.open_rides('borzo') $$), '', 'or lists the open rides');

select tests.login('handler_a');
select is(public.rider_trip(tests.id('ride_1')), jsonb_build_object(
  'booked_by', tests.id('handler_a'), 'goods', 'Test groceries', 'partners', '["borzo"]'::jsonb, 'value', 12000,
  'from', '{"name": "Shop A", "address": "A Street", "lat": 17.4, "lng": 78.4, "phone": "+12025550103"}'::jsonb,
  'to', '{"address": "1 Test Road", "lat": 17.41, "lng": 78.42, "note": "Blue gate", "phone": "+12025550107"}'::jsonb
), 'the partner hears the way, the goods and whom to call, and no name of the customer');
select is(tests.trip('order_1'), '422 payment Riders don''t take cash for a shop. Deliver this order yourself.',
  'an order with cash gets no rider');
select is(tests.trip('nothing'), '404 This order no longer exists.', 'nor an order that is gone');
select tests.logout();
update public."order" set fulfilment = 'pickup', delivery_address_snapshot = null, delivery_fee = 0, grand_total = 12000
  where id = tests.id('ride_3');
select tests.login('handler_a');
select is(tests.trip('ride_3'), '422 fulfilment The customer collects this order.', 'nor one that the customer collects');
select tests.logout();
update public."order" set fulfilment = 'delivery', delivery_fee = 2000, grand_total = 14000,
  delivery_address_snapshot = (select o.delivery_address_snapshot from public."order" o where o.id = tests.id('ride_1'))
  where id = tests.id('ride_3');
select is(tests.request('ride_3', partner => 'quick'),
  '422 partner This delivery service is switched off. Look at the prices again.', 'a partner that is off gets no booking');
select is(tests.request('ride_3', paid => 13000),
  '422 paid The total has changed. Look at what the customer has to pay again.', 'and the shop has to know the total of now');
select tests.login('handler_a');
select tests.logout();

insert into public.order_item (id, order_id, name_snapshot, ordered_weight, unit_price, line_total)
  values (tests.id('tomatoes'), tests.id('ride_1'), 'Tomatoes', 0.75, 4000, 3000);
select is(tests.request('ride_1'), '422 weights Enter the weights first. The customer pays when the total is final.',
  'nor one that can still cost more or less');
update public.order_item set removed_by_seller = true where id = tests.id('tomatoes');
select tests.login('handler_a');
select is(tests.trip('ride_1'), 'done', 'an item that was taken out needs no weight');
select tests.logout();

select is(left(tests.request('ride_1', 0), 5), '23514', 'a ride has a weight');
select is(left(tests.request('ride_1', 21), 5), '23514', 'that fits on a motorbike');

-- A booking ------------------------------------------------------------------------------

select is(tests.request('ride_1'), 'done', 'the server saves a booking');
select is(tests.now('ride_1'), 'accepted / requested', 'before the partner knows of it');
select is((b.shop_id, b.booked_by, b.weight_kg, b.quoted_fee, b.search_deadline - b.created_at)::text,
  (tests.id('shop_a'), tests.id('handler_a'), 5, 8427, interval '15 minutes')::text,
  'with who, the weight, the price and the time to find a rider') from tests.booking('ride_1') b;
select is(tests.request('ride_1'), '422 booking A rider is already booked for this order.', 'a second one is refused');
select tests.login('handler_a');
select is(tests.trip('ride_1'), '422 booking A rider is already booked for this order.', 'also before asking for the price');
select tests.logout();

select is(tests.who_can($$ select 1 from public.rider_booking $$), 'admin handler_a manager_a owner_a',
  'people with orders.view in this shop and the Super Admin see it');
select is(tests.who_can($$ update public.rider_booking set quoted_fee = 1 $$), '', 'nobody changes it by hand');
select is(tests.who_can($$ delete from public.rider_booking $$), '', 'or deletes it');

-- From the shop to the customer --------------------------------------------------------------

select tests.news('ride_1', 'searching');
select is(tests.now('ride_1'), 'accepted / searching', 'the order stays while the partner looks for a rider');
select is((tests.booking('ride_1')).partner_ref, 'ref of ride_1', 'the number of the partner is kept');
select tests.news('ride_1', 'rider_found', rider => 'Ravi');
select is(tests.now('ride_1'), 'accepted / rider_found Ravi', 'and when there is one');
select tests.news('ride_1', 'searching', later => '-1 second');
select is(tests.now('ride_1'), 'accepted / rider_found Ravi', 'an older answer that comes later changes nothing');
select tests.news('ride_1', 'at_shop', rider => 'Ravi');
select is(tests.now('ride_1'), 'accepted / at_shop Ravi', 'and when the rider is at the shop');
select tests.news('ride_1', 'picked_up', rider => 'Ravi');
select is(tests.now('ride_1'), 'out_for_delivery / picked_up Ravi', 'with the goods, the order is out for delivery');
select isnt((tests.booking('ride_1')).picked_up_at, null, 'and the time is kept');
select tests.login('owner_a');
select is(tests.outcome(format('select public.cancel_rider(%L)', tests.id('ride_1'))),
  '422 status The rider has the order already.', 'then it is too late to cancel');
select tests.logout();
select tests.news('ride_1', 'delivered', 9000, 'Ravi');
select is(tests.now('ride_1'), 'delivered / delivered Ravi 9000', 'then it is delivered, with what it cost in the end');
select is((select payment_method_recorded::text from public."order" where id = tests.id('ride_1')), 'upi', 'and paid by UPI');
select results_eq(
  format('select from_status::text, to_status::text, actor_id from public.order_event where order_id = %L and from_status <> ''new'' order by from_status', tests.id('ride_1')),
  $$ values ('accepted', 'out_for_delivery', null::uuid), ('out_for_delivery', 'delivered', null) $$,
  'the history has both steps, made by nobody of ours');
select tests.news('ride_1', 'returned', 1, 'Someone');
select is(tests.now('ride_1'), 'delivered / delivered Ravi 9000', 'after the end nothing changes any more');
select is(tests.request('ride_1'), '422 status This order is already delivered.', 'and no other rider can be booked');

-- News can get lost: the first that comes is about the end.
select tests.request('ride_2');
select tests.news('ride_2', 'delivered');
select is(tests.now('ride_2'), 'delivered / delivered 8427', 'the end alone is enough');
select is((select string_agg(to_status::text, ' ' order by to_status) from public.order_event
    where order_id = tests.id('ride_2') and from_status <> 'new'),
  'out_for_delivery delivered', 'and the order still takes one step after the other');

-- No rider -----------------------------------------------------------------------------------

create function tests.reopen(name text) returns void language sql as $$
  delete from public.rider_booking where order_id = tests.id(name);
  update public."order" set status = 'preparing', payment_method_recorded = null, cancelled_by = null, cancel_reason = null
  where id = tests.id(name);
  select tests.request(name);
  select tests.news(name, 'searching');
$$;
create function tests.late(name text) returns void language sql as $$
  update public.rider_booking set search_deadline = now() - interval '1 second' where order_id = tests.id(name)
$$;

select tests.reopen('ride_3');
select tests.news('ride_3', 'cancelled');
select is(tests.now('ride_3'), 'preparing / cancelled', 'the partner can cancel, and the order stays');
select is(tests.request('ride_3'), 'done', 'then the shop can book again');

select tests.reopen('ride_3');
select tests.late('ride_3');
select tests.news('ride_3', 'cancelled');
select is(tests.now('ride_3'), 'preparing / no_rider', 'cancelled after the time to look means that there was no rider');

select tests.reopen('ride_3');
select tests.news('ride_3', 'rider_found', rider => 'Ravi');
select tests.late('ride_3');
select tests.news('ride_3', 'searching');
select is(tests.now('ride_3'), 'preparing / searching', 'when the rider cancels, the partner looks for another one');
select ok((tests.booking('ride_3')).search_deadline = now() + interval '15 minutes', 'and the time starts again');

select tests.news('ride_3', 'rider_found', rider => 'Ravi');
select tests.late('ride_3');
select tests.news('ride_3', 'cancelled');
select is(tests.now('ride_3'), 'preparing / cancelled', 'cancelled with a rider is not "no rider"');

select tests.reopen('ride_3');
select tests.news('ride_3', 'returning', rider => 'Ravi');
select is(tests.now('ride_3'), 'out_for_delivery / returning Ravi', 'the goods come back');
select tests.login('handler_a');
select is(tests.outcome(format('select public.cancel_order(%L, ''Too busy'')', tests.id('ride_3'))),
  '422 status This order is already out for delivery.', 'on the way back, the shop can''t cancel the order yet');
select tests.logout();
select tests.news('ride_3', 'returned', 16854, 'Ravi');
select is(tests.now('ride_3'), 'out_for_delivery / returned Ravi 16854', 'and the shop decides what happens then');
select is(tests.who_can(format('select public.set_order_status(%L, ''delivered'', ''upi'')', tests.id('ride_3'))),
  'handler_a manager_a owner_a', 'people with orders.update can deliver it themselves');
select is(tests.who_can(format('select public.cancel_order(%L, ''Could not be delivered'')', tests.id('ride_3'))),
  'handler_a manager_a owner_a', 'or cancel it');
select tests.login('handler_a');
select is(tests.outcome(format('select public.cancel_order(%L, '' '')', tests.id('ride_3'))),
  '422 reason Choose a reason.', 'not without a reason');
select is(tests.outcome(format('select public.cancel_order(%L, ''Could not be delivered'')', tests.id('ride_3'))), 'done',
  'and the reason is up to the shop');
select tests.logout();
select is(tests.now('ride_3'), 'cancelled / returned Ravi 16854', 'the order is cancelled, and the ride stays as it was');
select is((select row(e.from_status, e.actor_id, o.cancelled_by, o.cancel_reason)::text
    from public.order_event e join public."order" o on o.id = e.order_id
    where o.id = tests.id('ride_3') and e.to_status = 'cancelled'),
  row('out_for_delivery'::text, tests.id('handler_a'), 'staff'::text, 'Could not be delivered'::text)::text,
  'the history says who did it, and why');

select throws_ok($$ update public.rider_booking set finished_at = null $$, '23514', null, 'a ride that is over has a time');

-- A customer who pays the rider ------------------------------------------------------------------

update public.app_setting set value = 'on' where key = 'riders_quick';
create function tests.money(name text) returns text language sql stable as $$
  select concat_ws(' ', o.items_total, o.delivery_fee, o.grand_total) from public."order" o where o.id = tests.id(name)
$$;
create function tests.quick(name text) returns text language sql as $$
  delete from public.rider_booking where order_id = tests.id(name);
  update public."order" set status = 'preparing', payment_method_recorded = null, cancelled_by = null,
    cancel_reason = null, delivery_fee = 2000, grand_total = items_total + 2000 where id = tests.id(name);
  select tests.request(name, partner => 'quick', customer_pays => true);
$$;
-- What this person reads about the rider of an order.
create function tests.seen_by(who text, name text) returns jsonb language plpgsql as $$
declare
  seen jsonb;
begin
  perform tests.login(who);
  select public.rider(o) into seen from public."order" o where o.id = tests.id(name);
  perform tests.logout();
  return seen;
end;
$$;

update public."order" set status = 'preparing' where id = tests.id('ride_3');
select is(tests.request('ride_3', partner => 'quick', customer_pays => true, paid => 14000),
  '422 paid The total has changed. Look at what the customer has to pay again.', 'the delivery fee is not part of the total then');
select is(tests.quick('ride_3'), 'done', 'the customer can pay the rider');
select is(tests.money('ride_3'), '12000 0 12000', 'and the delivery fee of the shop comes off');
select is(tests.seen_by('customer_1', 'ride_3'), '{"status": "requested", "paid": 12000, "fee": 8427}',
  'the customer sees what to pay the rider');
select is(tests.seen_by('owner_a', 'ride_3'), null, 'which is for nobody else');
select tests.login('customer_2');
select is(public.rider(jsonb_populate_record(null::public."order",
    jsonb_build_object('id', tests.id('ride_3'), 'customer_id', tests.id('customer_2')))), null,
  'also when somebody claims that the order is theirs');
select tests.logout();

select tests.news('ride_3', 'rider_found', 9000, 'Ravi');
select is(tests.seen_by('customer_1', 'ride_3'),
  '{"status": "rider_found", "paid": 12000, "fee": 9000, "name": "Ravi", "phone": "+918880000004", "tracking_url": "https://track.example/ride_3"}',
  'then who it is, and where');
select tests.news('ride_3', 'picked_up', 9000, 'Ravi');
select is(tests.seen_by('customer_1', 'ride_3') ->> 'name', 'Ravi', 'until the order is there');
select tests.news('ride_3', 'delivered', 9000, 'Ravi');
select is(tests.seen_by('customer_1', 'ride_3'), '{"status": "delivered", "paid": 12000, "fee": 9000}', 'and nobody after that');
select is(tests.money('ride_3'), '12000 0 12000', 'the shop gets no delivery fee for a rider that the customer paid');

create function tests.money_after(status text) returns text language sql as $$
  select tests.quick('ride_3');
  select tests.news('ride_3', 'searching');
  select tests.news('ride_3', money_after.status);
  select tests.money('ride_3');
$$;
select is(tests.money_after('cancelled'), '12000 2000 14000', 'without a rider, the fee goes back on');
select is(tests.seen_by('customer_1', 'ride_3') ->> 'paid', '12000', 'and the customer has only paid the rest');
select is(tests.money_after('returned'), '12000 2000 14000', 'also when the order comes back');
select tests.quick('ride_3');
select tests.late('ride_3');
select tests.news('ride_3', 'cancelled');
select is(tests.now('ride_3') || ' ' || tests.money('ride_3'), 'preparing / no_rider 12000 2000 14000', 'and when nobody is found');
select tests.reopen('ride_3');
select is((select row(b.paid, b.waived_fee, b.customer_pays)::text from tests.booking('ride_3') b), '(14000,0,f)',
  'a shop that pays the rider keeps its fee');
select is(tests.money('ride_3'), '12000 2000 14000', 'and the customer pays it');
select is(tests.seen_by('customer_1', 'ride_3'), '{"status": "searching", "paid": 14000, "fee": null}',
  'they have nothing to pay the rider');

-- What the shop hears on its phones --------------------------------------------------------------

insert into public.device (user_id, fcm_token)
  select tests.id(name), 'phone of ' || name from unnest('{owner_a,owner_b,customer_1}'::text[]) name;
create function tests.alert(status text) returns text language sql as $$
  select (n ->> 'status') || ': ' || (n ->> 'tokens') || case when n ->> 'order_id' = tests.id('ride_3')::text then '' else ' wrong order' end
  from tests.booking('ride_3') b, public.save_ride(b.id, coalesce(b.asked_at, now()) + interval '1 second', 'ref of ride_3',
    alert.status::public.rider_status, 8427) n
$$;
select is(tests.alert('rider_found'), null, 'a rider on the way is no alert');
select is(tests.alert('at_shop'), 'at_shop: ["phone of owner_a"]', 'one who waits at the shop is');
select is(tests.alert('at_shop'), null, 'once');
select is(tests.alert('picked_up'), null, 'the way to the customer is none');
select is(tests.alert('returning'), 'returning: ["phone of owner_a"]', 'an order that comes back is one');
select tests.reopen('ride_3');
select is(tests.alert('cancelled'), 'cancelled: ["phone of owner_a"]', 'and a rider who does not come');
select tests.reopen('ride_3');
select tests.late('ride_3');
select is(tests.alert('cancelled'), 'no_rider: ["phone of owner_a"]', 'or was not found');
select tests.reopen('ride_3');
update public.rider_booking set cancel_asked_at = now() where order_id = tests.id('ride_3');
select is(tests.alert('cancelled'), null, 'but not when the shop has cancelled');

-- Cancelling a rider ---------------------------------------------------------------------------

delete from vault.secrets where name in ('push_url', 'push_secret');
delete from net.http_request_queue;
create function tests.asked() returns text language sql as $$
  with gone as (delete from net.http_request_queue where url like '%/rides' returning url, headers ->> 'authorization' as login)
  select coalesce(string_agg(url || ' ' || login, ', '), 'nobody') from gone
$$;
create function tests.cancel_ride(name text) returns text language plpgsql as $$
declare
  answer text;
begin
  perform tests.login('handler_a');
  answer := tests.outcome(format('select public.cancel_rider(%L)', tests.id(name)));
  perform tests.logout();
  return answer;
end;
$$;

select tests.reopen('ride_3');
select is(tests.cancel_ride('ride_3'), 'done', 'the shop cancels before the server is set up');
select is(tests.now('ride_3'), 'preparing / searching cancel asked', 'it is kept until the partner has done it');
select is(tests.asked(), 'nobody', 'and nothing is sent');

select vault.create_secret('https://app.example/api/hooks/order-event', 'push_url');
select vault.create_secret('test-secret', 'push_secret');
select tests.reopen('ride_3');
select is(tests.cancel_ride('ride_3'), 'done', 'the shop cancels');
select is(tests.asked(), 'https://app.example/api/hooks/rides Bearer test-secret', 'and the server is asked at once');
select is(tests.cancel_ride('ride_3'), 'done', 'a second tap is fine');
select is(tests.asked(), 'nobody', 'and asks nobody again');
select tests.late('ride_3');
select tests.news('ride_3', 'cancelled');
select is(tests.now('ride_3'), 'preparing / cancelled cancel asked', 'what the shop cancelled is not "no rider"');
select is(tests.cancel_ride('ride_3'), 'done', 'without a rider there is nothing to do');

create function tests.by_hand(ride text, next text) returns text language plpgsql as $$
begin
  perform tests.reopen('ride_3');
  if ride <> 'searching' then
    perform tests.news('ride_3', ride, rider => 'Ravi');
  end if;
  update public."order" set status = next::public.order_status,
    cancelled_by = case when next = 'cancelled' then 'staff'::public.order_canceller end,
    cancel_reason = case when next = 'cancelled' then 'Too busy' end,
    payment_method_recorded = case when next = 'delivered' then 'upi'::public.payment_method end
  where id = tests.id('ride_3');
  perform tests.asked();
  return tests.now('ride_3');
end;
$$;
select is(tests.by_hand('searching', 'cancelled'), 'cancelled / searching cancel asked', 'a cancelled order needs no rider');
select is(tests.by_hand('at_shop', 'cancelled'), 'cancelled / at_shop Ravi cancel asked', 'also when the rider is there');
select is(tests.by_hand('searching', 'out_for_delivery'), 'out_for_delivery / searching cancel asked',
  'nor one that the shop delivers itself');
select is(tests.by_hand('at_shop', 'out_for_delivery'), 'out_for_delivery / at_shop Ravi',
  'but with a rider in the shop, the rider has it');
select tests.news('ride_3', 'picked_up', rider => 'Ravi');
select is(tests.now('ride_3'), 'out_for_delivery / picked_up Ravi', 'as the partner says a little later');
select is(tests.by_hand('rider_found', 'delivered'), 'delivered / rider_found Ravi cancel asked',
  'an order that is delivered already needs none');
select tests.news('ride_3', 'picked_up', rider => 'Ravi');
select is(tests.now('ride_3'), 'delivered / picked_up Ravi cancel asked', 'and news about the ride does not open it again');

-- What the server looks after ------------------------------------------------------------------

select tests.reopen('ride_3');
select tests.late('ride_3');
set local role service_role;
select results_eq(
  $$ select r.partner_ref, r.is_late, r.is_cancel_asked from public.open_rides('borzo') r $$,
  $$ values ('ref of ride_3', true, false) $$, 'the server sees what is open, and that no rider came');
select is((select count(*)::int from public.open_rides('borzo', 'ref of ride_1')), 0, 'or one ride, if it is open');
select is((select count(*)::int from public.open_rides('other')), 0, 'of one partner');
select is((select string_agg(distinct partner, ' ') from public.open_rides()), 'borzo', 'or of all, with their names');
reset role;
select tests.news('ride_3', 'rider_found', rider => 'Ravi');
select tests.late('ride_3');
select is((select is_late from public.open_rides('borzo')), false, 'a ride with a rider is never late');

select private.ask_for_rides();
select is(tests.asked(), 'https://app.example/api/hooks/rides Bearer test-secret', 'it is asked every minute');
select is((select schedule || ' ' || command from cron.job where jobname = 'check-rides'),
  '* * * * * select private.ask_for_rides()', 'by a job');
select vault.update_secret((select id from vault.secrets where name = 'push_url'), 'no address');
select is(tests.cancel_ride('ride_3'), 'done', 'a server that cannot be asked stops nothing');
select tests.news('ride_3', 'cancelled');
select vault.update_secret((select id from vault.secrets where name = 'push_url'), 'https://app.example/api/hooks/order-event');
select private.ask_for_rides();
select is(tests.asked(), 'nobody', 'and nobody is asked while no ride is open');

-- Live updates and privacy -----------------------------------------------------------------------

create function tests.told_about(status text) returns text language plpgsql as $$
begin
  delete from realtime.messages;
  perform tests.news('ride_3', status, rider => 'Ravi');
  return (
    select concat_ws(' ', count(*) filter (where topic = 'orders:' || tests.id('shop_a')),
      count(*) filter (where topic = 'customer:' || tests.id('customer_1')), count(*))
    from realtime.messages
  );
end;
$$;
select tests.reopen('ride_3');
-- As in 11_answer_orders_test.sql: only Realtime makes the table for today.
select case when to_regclass('realtime.messages_' || to_char(now() at time zone 'utc', 'YYYY_MM_DD')) is null
  then skip('Realtime has not run today. "supabase start" starts it.', 2)
  else collect_tap(
    is(tests.told_about('rider_found'), '1 1 2', 'the screens of the shop and the customer load again when there is news'),
    is(tests.told_about('rider_found'), '0 0 0', 'and not when it is the same as before'))
end;

create function tests.forget() returns void language plpgsql as $$
begin
  execute (select command from cron.job where jobname = 'forget-riders');
end;
$$;
select tests.news('ride_3', 'delivered', rider => 'Ravi');
select tests.forget();
select is((tests.booking('ride_3')).rider_name, 'Ravi', 'the name of a rider stays for a month');
update public.rider_booking set finished_at = now() - interval '31 days' where order_id = tests.id('ride_3');
select tests.forget();
select is((select row(b.rider_name, b.rider_phone, b.tracking_url, b.fee)::text from tests.booking('ride_3') b),
  '(,,,8427)', 'then only the ride is left');

select * from finish();
rollback;
