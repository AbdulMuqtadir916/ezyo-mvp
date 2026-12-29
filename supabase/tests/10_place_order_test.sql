-- Issue #19: placing an order. The people and shops are in fixtures.psql.
begin;
\ir fixtures.psql
select plan(36);

-- Shop A is open all day and sells apples (₹120 per kg, 0.5 to 5 in steps of 0.25), eggs
-- (₹70) and rice in two sizes. Its minimum is ₹100 and delivery is ₹20.
update public.shop set delivery_radius_km = 5, min_order_value = 10000, delivery_fee = 2000,
  opening_hours = (
    select jsonb_object_agg(d, '[["00:00", "12:00"], ["12:00", "00:00"]]'::jsonb)
    from unnest('{mon,tue,wed,thu,fri,sat,sun}'::text[]) d
  )
where id = tests.id('shop_a');
update public.subscription set status = 'active', paid_until = (now() at time zone 'Asia/Kolkata')::date;
insert into public.catalog_node (id, shop_id, parent_id, node_type, name, depth, sort_order) values
  (tests.id('eggs'), tests.id('shop_a'), null, 'product', 'Eggs', 1, 3),
  (tests.id('rice'), tests.id('shop_a'), null, 'product', 'Rice', 1, 4);
insert into public.product_details (node_id, unit, variant_mode, selling_price) values
  (tests.id('eggs'), 'dozen', 'none', 7000),
  (tests.id('rice'), 'pack', 'size', null);
insert into public.size_variant (id, product_node_id, size_template_id, label, mrp, selling_price, in_stock) values
  (tests.id('rice_500g'), tests.id('rice'), tests.id('preset'), '500g', 6000, 5000, true),
  (tests.id('rice_1kg'), tests.id('rice'), tests.id('preset'), '1kg', 11000, 10000, false);
update public.customer_address set landmark = 'Blue gate' where id = tests.id('address_1');
insert into public.customer_address (id, user_id, label, address, lat, lng) values
  (tests.id('far'), tests.id('customer_1'), 'Far', '3 Test Road', 17.45, 78.4),
  (tests.id('of_someone_else'), tests.id('customer_2'), 'Home', '4 Test Road', 17.4, 78.4);

create function tests.line(product text, amount numeric, size text default null, mode text default null) returns jsonb
language sql as $$
  select jsonb_build_array(jsonb_build_object(
    'product_id', tests.id(product), 'size_id', tests.id(size), 'amount', amount, 'variant_mode', mode))
$$;
create function tests.place(
  key text, cart jsonb, seen bigint, address text default 'address_1', method public.payment_method default 'cash'
) returns jsonb
language sql as $$
  select public.place_order(tests.id(key), tests.id('shop_a'), tests.id(address), cart, method, seen)
$$;
create function tests.orders() returns bigint
language sql security definer as $$ select count(*) from public."order" $$;
grant execute on all functions in schema tests to authenticated;

select tests.login('customer_1');

-- One order
select is(
  tests.place('key_1', tests.line('apples', 1.25) || tests.line('rice', 2, 'rice_500g') || tests.line('eggs', 1), 34000) ->> 'is_new',
  'true', 'an order is placed');
create temp table placed as select o.* from public."order" o where o.idempotency_key = tests.id('key_1');
select results_eq(
  $$ select status::text, items_total, delivery_fee, grand_total, payment_method::text from placed $$,
  $$ values ('new', 32000, 2000, 34000, 'cash') $$, 'it is new, with totals from the database');
select ok((select customer_id = tests.id('customer_1') and shop_id = tests.id('shop_a') from placed), 'for this customer and shop');
select ok((select accept_deadline = created_at + interval '15 minutes' from placed), 'the shop has 15 minutes');
select is(
  (select delivery_address_snapshot from placed),
  '{"label": "Home", "address": "1 Test Road", "landmark": "Blue gate", "lat": 17.4, "lng": 78.4}'::jsonb,
  'the whole address is copied');
select results_eq(
  $$ select i.name_snapshot, i.quantity, i.ordered_weight, i.unit_price, i.line_total
     from public.order_item i join placed p on p.id = i.order_id order by i.name_snapshot $$,
  $$ values ('Apples', null::integer, 1.25::numeric(8, 3), 12000, 15000),
            ('Eggs', 1, null, 7000, 7000), ('Rice, 500g', 2, null, 5000, 10000) $$,
  'every line keeps its name, amount and price');
select results_eq(
  $$ select e.from_status::text, e.to_status::text, e.actor_id from public.order_event e join placed p on p.id = e.order_id $$,
  $$ values (null, 'new', tests.id('customer_1')) $$, 'the history starts, once');
select tests.logout();

-- Later changes leave it alone
update public.product_details set selling_price = 9900 where node_id = tests.id('eggs');
update public.catalog_node set name = 'Brown eggs' where id = tests.id('eggs');
update public.customer_address set address = 'Moved' where id = tests.id('address_1');
select results_eq(
  $$ select i.name_snapshot, i.unit_price from public.order_item i join placed p on p.id = i.order_id where i.node_id = tests.id('eggs') $$,
  $$ values ('Eggs', 7000) $$, 'a new name and price leave the order alone');
select is(
  (select o.delivery_address_snapshot ->> 'address' from public."order" o join placed p on p.id = o.id), '1 Test Road', 'so does a new address');
update public.product_details set selling_price = 7000 where node_id = tests.id('eggs');

-- The same key again
select tests.login('customer_1');
select is(
  tests.place('key_1', tests.line('apples', 1.25), 17000),
  (select jsonb_build_object('id', id, 'is_new', false) from placed), 'the same key gives the first order');
select is(
  tests.place('key_1', tests.line('eggs', 0), 0) ->> 'is_new', 'false', 'even when the cart is no good by now');
select is(tests.orders(), 4::bigint, 'and makes no second one');
select tests.logout();
select tests.login('customer_2');
select is(
  tests.outcome($$ select tests.place('key_1', tests.line('eggs', 2), 16000, 'of_someone_else') $$),
  '403 You do not have permission to do this.', 'the key of someone else gives nothing away');
select tests.logout();
select tests.login('stranger');
select is(
  tests.outcome($$ select tests.place('key_2', tests.line('eggs', 2), 16000) $$),
  '403 You do not have permission to do this.', 'nobody orders without a profile');
select tests.logout();

-- What is refused
select tests.login('customer_1');
create function pg_temp.refused(cart jsonb, seen bigint, address text default 'address_1', method text default 'cash') returns text
language sql as $$
  select tests.outcome(format('select tests.place(%L, %L, %s, %L, %L)', 'key_2', cart, seen, address, method))
$$;
select is(pg_temp.refused(tests.line('apples', 1.1), 15200), '422 items Some items cannot be ordered. Remove them to go on.', 'a weight between two steps');
select is(pg_temp.refused(tests.line('apples', 0.25), 5000), '422 items Some items cannot be ordered. Remove them to go on.', 'a weight below the smallest');
select is(pg_temp.refused(tests.line('apples', 5.25), 65000), '422 items Some items cannot be ordered. Remove them to go on.', 'a weight above the largest');
select is(pg_temp.refused(tests.line('rice', 1, 'rice_1kg'), 12000), '422 items Some items cannot be ordered. Remove them to go on.', 'a size that ran out');
select is(pg_temp.refused(tests.line('plums', 1), 22000), '422 items Some items cannot be ordered. Remove them to go on.', 'a hidden product');
select is(pg_temp.refused(tests.line('bread', 3), 14000), '422 items Some items cannot be ordered. Remove them to go on.', 'a product of another shop');
select is(pg_temp.refused('[]', 2000), '422 items Some items cannot be ordered. Remove them to go on.', 'an empty cart');
select is(pg_temp.refused(tests.line('eggs', 1), 9000), '422 minimum This is below the minimum order of the shop.', 'too little');
select is(pg_temp.refused(tests.line('eggs', 2), 16000, 'far'), '422 address Shop A can''t deliver to this address right now.', 'too far away');
select is(pg_temp.refused(tests.line('eggs', 2), 16000, 'of_someone_else'), '404 This address no longer exists.', 'the address of someone else');
select is(pg_temp.refused(tests.line('eggs', 2), 16000, 'address_1', 'upi'), '422 payment The shop does not take this way of paying. Choose another one.', 'a payment method the shop does not take');
select is(pg_temp.refused(tests.line('eggs', 2), 15999), '422 total The total has changed. Check it and order again.', 'another total than the customer saw');
select is(
  tests.outcome($$ select public.place_order(tests.id('key_2'), tests.id('shop_a'), tests.id('address_1'), tests.line('eggs', 2), null, 16000) $$),
  '422 payment The shop does not take this way of paying. Choose another one.', 'no payment method');
select is(
  tests.outcome($$ select public.place_order(tests.id('key_2'), tests.id('shop_a'), tests.id('address_1'), tests.line('eggs', 2), 'cash', null) $$),
  '422 total The total has changed. Check it and order again.', 'no total');
select tests.logout();

update public.product_details set in_stock = false where node_id = tests.id('eggs');
select tests.login('customer_1');
select is(pg_temp.refused(tests.line('eggs', 2), 16000), '422 items Some items cannot be ordered. Remove them to go on.', 'a product that ran out');
select tests.logout();
update public.product_details set in_stock = true where node_id = tests.id('eggs');
update public.shop set opening_hours = '{}' where id = tests.id('shop_a');
select tests.login('customer_1');
select is(pg_temp.refused(tests.line('eggs', 2), 16000), '422 closed Shop A is closed now.', 'a closed shop');
select is(tests.orders(), 4::bigint, 'nothing that was refused is saved');

-- How it was sold when it was picked
create function pg_temp.problem(cart jsonb) returns text
language sql as $$
  select coalesce(public.quote_order(tests.id('shop_a'), tests.id('address_1'), cart) -> 'lines' -> 0 ->> 'problem', 'fine')
$$;
select is(pg_temp.problem(tests.line('apples', 3, null, 'none')), 'amount', '3 pieces are not 3 kg');
select is(pg_temp.problem(tests.line('eggs', 1, null, 'weight')), 'amount', 'nor the other way round');
select is(pg_temp.problem(tests.line('apples', 3, null, 'weight')), 'fine', 'the same way of selling is fine');
select tests.logout();

select ok(
  not has_function_privilege('anon', 'public.place_order(uuid, uuid, uuid, jsonb, public.payment_method, bigint, public.order_fulfilment)', 'execute'),
  'only for people who are logged in');
select ok(
  not has_table_privilege('authenticated', 'public."order"', 'insert'), 'and there is no way around the function');

select * from finish();
rollback;
