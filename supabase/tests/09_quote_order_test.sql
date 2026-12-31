-- Issue #18: what a cart costs, and what blocks it. The people and shops are in fixtures.psql.
begin;
\ir fixtures.psql
select plan(33);

-- Shop A is open all day, delivers within 5 km and sells apples (₹120 per kg, 0.5 to 5 in
-- steps of 0.25), eggs (₹70) and rice in two sizes. Its minimum is ₹100, delivery is ₹20
-- and free from ₹499.
update public.shop set delivery_radius_km = 5, min_order_value = 10000, delivery_fee = 2000,
  free_delivery_above = 49900, accepted_payment_methods = '{cash,upi}', upi_id = 'shop-a@example',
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

create function tests.line(product text, amount numeric, size text default null) returns jsonb
language sql as $$
  select jsonb_build_array(jsonb_build_object(
    'product_id', tests.id(product), 'size_id', tests.id(size), 'amount', amount))
$$;
create function tests.quote(cart jsonb, address text default 'address_1') returns jsonb
language sql as $$ select public.quote_order(tests.id('shop_a'), tests.id(address), cart) $$;
-- "items + fee = total", and what blocks it
create function tests.sum_of(cart jsonb) returns text
language sql as $$
  select concat_ws(' ', q ->> 'items_total', '+', q ->> 'delivery_fee', '=', q ->> 'grand_total', q ->> 'blocked_by')
  from tests.quote(cart) q
$$;
create function tests.problem(cart jsonb) returns text
language sql as $$ select coalesce(tests.quote(cart) -> 'lines' -> 0 ->> 'problem', 'fine') $$;
grant execute on all functions in schema tests to authenticated;

select tests.login('customer_1');

-- Prices and totals
select is(tests.sum_of(tests.line('eggs', 2)), '14000 + 2000 = 16000', 'a count times the price, plus the fee');
select is(tests.sum_of(tests.line('apples', 1.25)), '15000 + 2000 = 17000', 'a weight times the price');
select is(tests.sum_of(tests.line('rice', 3, 'rice_500g')), '15000 + 2000 = 17000', 'the price of the size');
select is(tests.sum_of(tests.line('eggs', 1) || tests.line('apples', 0.5)), '13000 + 2000 = 15000', 'lines add up');
select is(tests.quote(tests.line('rice', 1, 'rice_500g')) -> 'lines' -> 0 ->> 'name', 'Rice, 500g', 'the size is in the name');
select is(
  tests.sum_of(jsonb_set(tests.line('eggs', 2), '{0,unit_price}', '1')),
  '14000 + 2000 = 16000', 'a price from the browser is ignored');

-- The fee and the minimum
select is(tests.sum_of(tests.line('eggs', 7)), '49000 + 2000 = 51000', 'the fee counts just below the free amount');
select is(tests.sum_of(tests.line('eggs', 7) || tests.line('rice', 1, 'rice_500g')), '54000 + 0 = 54000', 'no fee above it');
select tests.logout();
update public.shop set free_delivery_above = 49000 where id = tests.id('shop_a');
select tests.login('customer_1');
select is(tests.sum_of(tests.line('eggs', 7)), '49000 + 0 = 49000', 'nor at exactly that amount');
select is(tests.sum_of(tests.line('eggs', 1)), '7000 + 2000 = 9000 minimum', 'blocked below the minimum');
select is(tests.sum_of(tests.line('rice', 2, 'rice_500g')), '10000 + 2000 = 12000', 'the minimum itself is enough, without the fee');
select tests.logout();
update public.shop set free_delivery_above = null, min_order_value = null where id = tests.id('shop_a');
select tests.login('customer_1');
select is(tests.sum_of(tests.line('eggs', 50)), '350000 + 2000 = 352000', 'no free delivery unless the shop offers it');
select is(tests.sum_of(tests.line('eggs', 1)), '7000 + 2000 = 9000', 'no minimum unless the shop sets one');

-- Lines that cannot be ordered
select is(tests.problem(tests.line('apples', 5)), 'fine', 'the largest weight');
select is(tests.problem(tests.line('apples', 0.6)), 'amount', 'a weight between two steps');
select is(tests.problem(tests.line('apples', 0.25)), 'amount', 'a weight below the smallest');
select is(tests.problem(tests.line('apples', 5.25)), 'amount', 'a weight above the largest');
select is(tests.problem(tests.line('eggs', 1.5)), 'amount', 'half a count');
select is(tests.problem(tests.line('eggs', 0)), 'amount', 'none');
select is(tests.problem(tests.line('eggs', 100)), 'amount', 'more than 99');
select is(tests.problem(tests.line('rice', 1, 'rice_1kg')), 'out_of_stock', 'a size that ran out');
select is(tests.problem(tests.line('rice', 1)), 'gone', 'a product with sizes, without one');
select is(tests.problem(tests.line('eggs', 1, 'rice_500g')), 'gone', 'a size of another product');
select is(tests.problem(tests.line('bread', 1)), 'gone', 'a product of another shop');
select is(
  tests.quote(tests.line('plums', 1)) -> 'lines' -> 0 ->> 'name', null, 'a hidden product does not give away its name');
select is(
  tests.sum_of(tests.line('eggs', 2) || tests.line('rice', 1, 'rice_1kg')),
  '14000 + 2000 = 16000 items', 'one bad line blocks the order and is not counted');
select is(tests.quote('[]') ->> 'blocked_by', 'items', 'an empty cart cannot be ordered');
select tests.logout();

-- The shop and the address
insert into public.customer_address (id, user_id, label, address, lat, lng) values
  (tests.id('far'), tests.id('customer_1'), 'Far', '3 Test Road', 17.45, 78.4),
  (tests.id('of_someone_else'), tests.id('customer_2'), 'Home', '4 Test Road', 17.4, 78.4);
select tests.login('customer_1');
select is(tests.quote(tests.line('eggs', 2), 'far') ->> 'blocked_by', 'address', 'blocked outside the radius');
select is(
  tests.outcome($$ select tests.quote('[]', 'of_someone_else') $$),
  '404 This address no longer exists.', 'nobody uses the address of someone else');
select tests.logout();
update public.product_details set in_stock = false where node_id = tests.id('eggs');
select tests.login('customer_1');
select is(tests.problem(tests.line('eggs', 1)), 'out_of_stock', 'a product that ran out');
select tests.logout();
update public.shop set opening_hours = '{}' where id = tests.id('shop_a');
select tests.login('customer_1');
select is(tests.quote(tests.line('apples', 1)) ->> 'blocked_by', 'closed', 'blocked while the shop is closed');
select tests.logout();
update public.subscription set paid_until = null, status = 'lapsed' where shop_id = tests.id('shop_a');
select tests.login('customer_1');
select is(tests.quote(tests.line('apples', 1)) ->> 'blocked_by', 'address', 'blocked when the subscription ran out');
select tests.logout();
select ok(
  not has_function_privilege('anon', 'public.quote_order(uuid, uuid, jsonb, public.order_fulfilment)', 'execute'), 'only for people who are logged in');

select * from finish();
rollback;
