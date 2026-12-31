-- Issue #29: the Super Admin adds shops, and changes the settings of the platform.
begin;
\ir fixtures.psql
select plan(27);

create function tests.save(phone text, code text default 'new-shop', id text default 'new_shop', amount int default 49900,
  owner_name text default 'New owner') returns text language sql as $$
  select tests.outcome(format(
    'select public.save_shop(%L, %L, %L, %L, %L, 17.4, 78.4, %L, %s, %L)',
    tests.id(id), code, ' New shop ', tests.id('groceries'), 'New street', phone, amount, owner_name))
$$;

select is(tests.who_can($$ select public.save_shop(tests.id('new_shop'), 'new-shop', 'New shop',
    tests.id('groceries'), 'New street', 17.4, 78.4, '+12025550109', 49900) $$),
  'admin', 'only the Super Admin adds a shop');

-- Done when: the owner's first login lands on their shop ----------------------------------------

select tests.login('admin');
select is(tests.save('+12025550109'), 'done', 'a shop for someone who has never logged in');
select tests.logout();
select results_eq(
  $$ select name, code, address, opening_hours, delivery_radius_km from public.shop where id = tests.id('new_shop') $$,
  $$ values ('New shop'::text, 'new-shop'::text, 'New street'::text, '{}'::jsonb, 0::numeric(5, 2)) $$,
  'it is closed until the owner sets it up');
select results_eq(
  $$ select status::text, paid_until, monthly_amount from public.subscription where shop_id = tests.id('new_shop') $$,
  $$ values ('lapsed', null::date, 49900) $$, 'and has a subscription that is not paid yet');

select tests.login('stranger');
select is((select name from public.ensure_profile()), 'New owner', 'the first login finds the profile');
select results_eq($$ select id from public.shop where owner_user_id = (select id from public.ensure_profile()) $$,
  $$ values (tests.id('new_shop')) $$, 'and with it the shop');
select is(tests.outcome($$ update public.shop set delivery_radius_km = 3 where id = tests.id('new_shop') returning id $$),
  'done', 'which the owner can set up');
select tests.logout();
select is((select delivery_radius_km from public.shop where id = tests.id('new_shop')), 3::numeric, 'and that is saved');

-- Changing it -----------------------------------------------------------------------------------

select tests.login('admin');
select is(tests.save('+12025550109', amount => 59900, owner_name => 'Other name'), 'done', 'the same shop again changes it');
select tests.logout();
select is((select monthly_amount from public.subscription where shop_id = tests.id('new_shop')), 59900, 'with the new amount');
select is((select delivery_radius_km from public.shop where id = tests.id('new_shop')), 3::numeric, 'what the owner set stays');
select is((select name from public.profiles where phone = '+12025550109'), 'New owner', 'and so does the name of the owner');

select tests.login('admin');
select is(tests.save('+12025550110', code => 'test-shop-a', id => 'other'), '422 code Another shop has this code already.', 'a code belongs to one shop');
select is(tests.save('+12025550101', id => 'other', code => 'other'), '422 owner This number already owns another shop.', 'and an owner has one shop');
select is(tests.save('+12025550107'), 'done', 'a customer can become the owner');
select tests.logout();
select is((select owner_user_id from public.shop where id = tests.id('new_shop')), tests.id('customer_1'), 'instead of the one before');
select is((select count(*)::int from public.profiles where phone = '+12025550110'), 0, 'a refused shop leaves nothing behind');

-- Categories, size lists and settings ----------------------------------------------------------

select is(tests.who_can($$ insert into public.shop_category (name) values ('Flowers') $$), 'admin', 'only the Super Admin adds categories');
select is(tests.who_can($$ update public.app_setting set value = '20' where key = 'order_accept_timeout_min' $$), 'admin', 'and changes settings');
select tests.login('admin');
select matches(tests.outcome($$ delete from public.shop_category where id = tests.id('groceries') $$), '^23503', 'a category with shops stays');
select matches(tests.outcome($$ delete from public.size_template where id = tests.id('preset') $$), '^23503', 'and so does a size list that is used');
select matches(tests.outcome($$ update public.app_setting set value = '0' where key = 'order_accept_timeout_min' $$), '^23514', 'a timeout is at least a minute');
select tests.logout();

-- Done when: timeout changes apply to new orders ------------------------------------------------

update public.shop set delivery_radius_km = 5, opening_hours = (
  select jsonb_object_agg(d, '[["00:00", "12:00"], ["12:00", "00:00"]]'::jsonb) from unnest('{mon,tue,wed,thu,fri,sat,sun}'::text[]) d);
update public.subscription set status = 'active', paid_until = current_date + 10;
create function tests.minutes(key text) returns int language plpgsql as $$
declare
  answer int;
begin
  perform tests.login('customer_1');
  perform public.place_order(tests.id(key), tests.id('shop_a'), tests.id('address_1'),
    jsonb_build_array(jsonb_build_object('product_id', tests.id('apples'), 'amount', 1, 'variant_mode', 'weight')), 'cash', 12000);
  perform tests.logout();
  select extract(epoch from o.accept_deadline - o.created_at) / 60 into answer
  from public."order" o where o.idempotency_key = tests.id(key);
  return answer;
end;
$$;
select is(tests.minutes('before'), 15, 'an order before the change has 15 minutes');
select tests.login('admin');
update public.app_setting set value = '20' where key = 'order_accept_timeout_min';
select tests.logout();
select is(tests.minutes('after') || ' ' || tests.minutes('before'), '20 15', 'a new one has 20, and the first one keeps its time');

-- Riders (#86) ----------------------------------------------------------------------------------

create function tests.riders(switch text) returns boolean language plpgsql as $$
begin
  perform tests.login('admin');
  execute format('select public.save_shop(s.id, s.code, s.name, s.shop_category_id, s.address, s.lat, s.lng,
    o.phone, 49900%s) from public.shop s join public.profiles o on o.id = s.owner_user_id where s.id = %L',
    switch, tests.id('shop_a'));
  perform tests.logout();
  return (select s.can_book_riders from public.shop s where s.id = tests.id('shop_a'));
end;
$$;
select is(tests.riders(''), false, 'riders are off for a shop');
select is(tests.riders(', can_book_riders => true'), true, 'until the Super Admin switches them on');
select is(tests.riders(''), true, 'and stay on when an older app saves the shop');

select * from finish();
rollback;
