-- Issue #79: what someone sees who is not signed in. The people and shops are in fixtures.psql.
begin;
\ir fixtures.psql

create function tests.is_closed(name name) returns boolean
language sql as $$
  select name <> all ('{catalog_node,product_details,size_variant,weight_config,
    nearby_shops,shown_shop_categories,quote_cart,is_visible,child_kind}');
$$;
select plan(32
  + (select count(*) from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm')
       and tests.is_closed(relname))::int
  + (select count(*) from pg_proc
     where pronamespace = 'public'::regnamespace and tests.is_closed(proname))::int);

-- The role and the claims of a request without a login.
create function tests.visit() returns void
language plpgsql as $$
begin
  perform tests.logout();
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  perform set_config('role', 'anon', true);
end $$;

-- Both shops are at 17.4, 78.4 and deliver up to 5 km away. Shop A is open all day, shop B never.
update public.shop set delivery_radius_km = 5, delivery_fee = 2000, free_delivery_above = 50000,
  min_order_value = 10000, upi_id = 'test@example', accepted_payment_methods = '{cash,upi}';
update public.shop set opening_hours = (
  select jsonb_object_agg(d, '[["00:00", "12:00"], ["12:00", "00:00"]]'::jsonb)
  from unnest('{mon,tue,wed,thu,fri,sat,sun}'::text[]) d
) where id = tests.id('shop_a');
update public.subscription set status = 'active', paid_until = (now() at time zone 'Asia/Kolkata')::date;

-- What the shops sell -------------------------------------------------------------------

-- What can be read about each item of the two shops, from all four tables.
create function tests.items_seen() returns text
language sql as $$
  select coalesce(string_agg(n.name
    || coalesce(' ' || d.unit, '')
    || coalesce(' ' || w.price_per_unit, '')
    || coalesce(' ' || v.label, ''), ', ' order by n.name), 'none')
  from public.catalog_node n
  left join public.product_details d on d.node_id = n.id
  left join public.weight_config w on w.product_node_id = n.id
  left join public.size_variant v on v.product_node_id = n.id
  where n.shop_id in (tests.id('shop_a'), tests.id('shop_b'))
$$;

select tests.visit();
select is(current_user::text, 'anon', 'nobody is signed in');
select is(tests.items_seen(), 'Apples kg 12000, Bread loaf, Fruit',
  'the items of the shops can be read, without what is hidden');
select is((select count(*)::int from public.product_details where node_id in (tests.id('plums'), tests.id('cake'))),
  0, 'the details of hidden items cannot');
select is((select count(*)::int from public.weight_config where product_node_id = tests.id('plums')),
  0, 'nor their weight prices');
select is((select count(*)::int from public.size_variant where product_node_id = tests.id('cake')),
  0, 'nor their sizes');
select is((select string_agg(n.name, ', ' order by n.name) from public.catalog_node n
    where public.is_visible(n) and n.shop_id = tests.id('shop_a')),
  'Apples, Fruit', 'the filter of the app works');
select is((select public.child_kind(n)::text from public.catalog_node n where n.id = tests.id('fruit')),
  'products', 'and what is inside a category');
select tests.logout();

update public.catalog_node set is_hidden = false where id = tests.id('cake');
select tests.visit();
select is(tests.items_seen(), 'Apples kg 12000, Bread loaf, Cake pack 1kg, Fruit', 'an item that is shown again has its sizes');
select tests.logout();

update public.subscription set status = 'lapsed', paid_until = (now() at time zone 'Asia/Kolkata')::date - 4
  where shop_id = tests.id('shop_a');
select tests.visit();
select is(tests.items_seen(), 'Bread loaf, Cake pack 1kg', 'nothing of a shop whose subscription ran out');
select is((select count(*)::int from public.product_details where node_id = tests.id('apples')),
  0, 'not even when someone knows the id');
select tests.logout();
select tests.login('customer_1');
select is(tests.items_seen(), 'Apples kg 12000, Bread loaf, Cake pack 1kg, Fruit',
  'people who are signed in still read it, because it can be in their orders');
select tests.logout();
update public.subscription set status = 'active', paid_until = (now() at time zone 'Asia/Kolkata')::date;

select tests.visit();
select throws_ok(format($$ update public.%I set %I = %I $$, t, c, c), '42501', null, t || ' cannot be changed')
from (values ('catalog_node', 'name'), ('product_details', 'unit'), ('size_variant', 'label'), ('weight_config', 'unit')) x (t, c);
select throws_ok($$ delete from public.catalog_node $$, '42501', null, 'nothing can be deleted');
select throws_ok(
  $$ insert into public.catalog_node (shop_id, node_type, name, depth) values (tests.id('shop_a'), 'category', 'New', 1) $$,
  '42501', null, 'nothing can be added');

-- Which shops deliver to a place ----------------------------------------------------------

select is((select string_agg(name, ', ') from public.nearby_shops(17.4, 78.4) where name in ('Shop A', 'Shop B')),
  'Shop A, Shop B', 'the shops that deliver to a place');
select is((select string_agg(name, ', ') from public.nearby_shops(17.45, 78.4) where name in ('Shop A', 'Shop B')),
  null, 'and not to a place that is too far');
select is((select string_agg(k, ' ' order by k) from public.nearby_shops(17.4, 78.4) s, jsonb_object_keys(to_jsonb(s)) k
    where s.name = 'Shop A'),
  'category category_find_words category_id category_image_url category_is_hidden category_sort_order delivery_fee distance_km free_delivery_above id is_open min_order_value name',
  'the owner, the address, the opening hours and the UPI ID are not in the answer');

-- What a cart costs -------------------------------------------------------------------------

create function pg_temp.quote(shop text, cart text, lat double precision default 17.4) returns jsonb
language sql as $$ select public.quote_cart(tests.id(shop), lat, 78.4, cart::jsonb) $$;
create function pg_temp.line(product text, amount numeric) returns text
language sql as $$
  select jsonb_build_array(jsonb_build_object('product_id', tests.id(product), 'size_id', null, 'amount', amount))::text
$$;

select results_eq(
  $$ select q->'items_total', q->'delivery_fee', q->'grand_total', q->>'blocked_by', q #>> '{lines,0,name}'
     from pg_temp.quote('shop_a', pg_temp.line('apples', 1.5)) q $$,
  $$ values ('18000'::jsonb, '2000'::jsonb, '20000'::jsonb, null::text, 'Apples') $$,
  'the database works out the price');
select is((select string_agg(k, ' ' order by k) from jsonb_object_keys(pg_temp.quote('shop_a', pg_temp.line('apples', 1))) k),
  'blocked_by delivery_fee free_delivery_above grand_total items_total lines min_order_value shop_name',
  'how the shop gets paid is not in the answer');
select is(pg_temp.quote('shop_a', pg_temp.line('apples', 0.5))->>'blocked_by', 'minimum', 'below the minimum order');
select is(pg_temp.quote('shop_a', pg_temp.line('apples', 1), 17.45)->>'blocked_by', 'address', 'too far away');
select is(pg_temp.quote('shop_b', pg_temp.line('bread', 3))->>'blocked_by', 'closed', 'a closed shop');
select is(pg_temp.quote('shop_a', '[]')->>'blocked_by', 'items', 'an empty cart');
select is(pg_temp.quote('shop_a', pg_temp.line('plums', 1)) #> '{lines,0}' ->> 'problem', 'gone', 'a hidden item');
select is(pg_temp.quote('shop_a', pg_temp.line('plums', 1)) #> '{lines,0}' ->> 'name', null, 'and its name stays hidden');
select throws_ok($$ select pg_temp.quote('nowhere', '[]') $$, 'PT404', null, 'an unknown shop');

select tests.logout();
update public.subscription set status = 'lapsed', paid_until = null where shop_id = tests.id('shop_b');
select tests.visit();
select throws_ok($$ select pg_temp.quote('shop_b', '[]') $$, 'PT404', null, 'a shop that is not on Ezyo');

select tests.login('customer_1');
select is(
  public.quote_order(tests.id('shop_a'), tests.id('address_1'), pg_temp.line('apples', 1.5)::jsonb)
    - '{accepted_payment_methods,upi_id,upi_qr_url,shop_address,shop_lat,shop_lng}'::text[],
  pg_temp.quote('shop_a', pg_temp.line('apples', 1.5)),
  'the price is the same after signing in');

-- Everything else is closed: one test for each table and each function, also for later ones ----

select tests.visit();
select throws_ok(format('select 1 from public.%I', relname), '42501', null, relname || ' cannot be read')
from pg_class
where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm') and tests.is_closed(relname)
order by relname;
select throws_ok(
  format('select public.%I(%s)', proname, (
    select string_agg('null::' || format_type(type, null), ', ' order by place)
    from unnest(proargtypes) with ordinality as t (type, place))),
  '42501', null, proname || ' cannot be called')
from pg_proc
where pronamespace = 'public'::regnamespace and tests.is_closed(proname)
order by proname;
select throws_ok('select private.paid_shops()', '42501', null, 'nothing in the schema private can be called');

select tests.logout();
select * from finish();
rollback;
