-- Issue #12: which shops a customer sees. The people and shops are in fixtures.psql.
begin;
\ir fixtures.psql
select plan(23);

-- Opening hours. 21 Dec 2026 is a Monday. India is 5:30 ahead of UTC.
create function tests.open_at(hours jsonb, india_time text) returns boolean
language sql as $$ select private.is_shop_open(hours, (india_time || '+05:30')::timestamptz) $$;

select ok(not tests.open_at('{}', '2026-12-21 12:00'), 'no hours means closed');
select ok(tests.open_at('{"mon": [["09:00", "13:00"]]}', '2026-12-21 09:00'), 'open from the first minute');
select ok(not tests.open_at('{"mon": [["09:00", "13:00"]]}', '2026-12-21 13:00'), 'closed at closing time');
select ok(not tests.open_at('{"mon": [["09:00", "13:00"]]}', '2026-12-22 10:00'), 'closed on a day without hours');
select ok(not tests.open_at('{"mon": [["09:00", "13:00"], ["16:00", "21:00"]]}', '2026-12-21 14:00'), 'closed in the lunch break');
select ok(tests.open_at('{"mon": [["09:00", "13:00"], ["16:00", "21:00"]]}', '2026-12-21 20:59'), 'open again after it');
select ok(tests.open_at('{"mon": [["18:00", "02:00"]]}', '2026-12-21 23:30'), 'open before midnight');
select ok(tests.open_at('{"mon": [["18:00", "02:00"]]}', '2026-12-22 01:30'), 'and after midnight, on Monday''s hours');
select ok(not tests.open_at('{"mon": [["18:00", "02:00"]]}', '2026-12-22 02:00'), 'until the closing time');
select ok(not tests.open_at('{"mon": [["18:00", "02:00"]]}', '2026-12-21 01:30'), 'but not in the night before Monday evening');
select ok(tests.open_at('{"mon": [["18:00", "02:00"]], "sun": [["18:00", "02:00"]]}', '2026-12-21 01:30'), 'Sunday night runs into Monday');

-- Distance
select ok(private.distance_km(17.4, 78.4, 17.4, 78.4) = 0, 'no distance to the same place');
select ok(abs(private.distance_km(17.3616, 78.4747, 17.4435, 78.3772) - 13.80) < 0.1, 'Charminar to Hitec City is about 13.8 km in a straight line');

-- Shops. Both are at 17.4, 78.4. Shop A is open all day, shop B never.
update public.shop set delivery_radius_km = 5;
update public.shop set opening_hours = (
  select jsonb_object_agg(d, '[["00:00", "12:00"], ["12:00", "00:00"]]'::jsonb)
  from unnest('{mon,tue,wed,thu,fri,sat,sun}'::text[]) d
) where id = tests.id('shop_a');
update public.subscription set status = 'active', paid_until = (now() at time zone 'Asia/Kolkata')::date;

create function tests.shops_seen(lat double precision default 17.4) returns text
language sql as $$
  select coalesce(string_agg(name || case when is_open then ' open' else ' closed' end, ', '), 'none')
  from public.nearby_shops(lat, 78.4) where name in ('Shop A', 'Shop B')
$$;
grant execute on all functions in schema tests to authenticated;

select tests.login('customer_1');
select is(tests.shops_seen(), 'Shop A open, Shop B closed', 'open shops come first, closed ones are marked');
select is(tests.shops_seen(17.44), 'Shop A open, Shop B closed', 'an address 4.4 km away is inside a 5 km radius');
select is(tests.shops_seen(17.45), 'none', 'an address 5.6 km away sees neither');
select tests.logout();

select tests.login('stranger');
select is(tests.shops_seen(), 'Shop A open, Shop B closed', 'a profile is not needed (21 tries it without a login)');
select tests.logout();

update public.subscription set paid_until = (now() at time zone 'Asia/Kolkata')::date - 3, status = 'lapsed'
where shop_id = tests.id('shop_a');
select tests.login('customer_1');
select is(tests.shops_seen(), 'Shop A open, Shop B closed', 'a lapsed shop stays for 3 days of grace');
select tests.logout();
update public.subscription set paid_until = paid_until - 1 where shop_id = tests.id('shop_a');
select tests.login('customer_1');
select is(tests.shops_seen(), 'Shop B closed', 'and is gone after them');
select tests.logout();
update public.subscription set paid_until = null where shop_id = tests.id('shop_a');
select tests.login('customer_1');
select is(tests.shops_seen(), 'Shop B closed', 'a shop that never paid is not shown');
select tests.logout();

update public.catalog_node set is_hidden = true where shop_id = tests.id('shop_b');
select tests.login('customer_1');
select is(tests.shops_seen(), 'none', 'neither is a shop with nothing to buy');

-- Addresses: people save their own, never someone else's
select lives_ok(
  $$ insert into public.customer_address (user_id, label, address, lat, lng)
     values (tests.id('customer_1'), 'Work', '2 Test Road', 17.4, 78.4) $$, 'a customer saves an address');
select throws_ok(
  $$ insert into public.customer_address (user_id, label, address, lat, lng)
     values (tests.id('customer_2'), 'Work', '2 Test Road', 17.4, 78.4) $$, '42501', null,
  'but not for someone else');

select * from finish();
rollback;
