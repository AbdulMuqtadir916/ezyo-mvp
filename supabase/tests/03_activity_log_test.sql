-- Issue #5: every change is logged with who, what, before, after and shop.
begin;
\ir fixtures.psql
select plan(16);

-- Every listed table, on insert, update and delete -----------------------------

delete from public.activity_log;
select tests.act_as('owner_a');

insert into public.shop_category (id, name) values (tests.id('x'), 'X');
insert into public.shop (id, code, owner_user_id, shop_category_id, name, lat, lng, address)
  values (tests.id('x'), 'test-x', tests.id('owner_a'), tests.id('x'), 'X', 17, 78, 'X');
insert into public.staff_member (id, shop_id, user_id, role_preset)
  values (tests.id('x'), tests.id('x'), tests.id('customer_2'), 'manager');
insert into public.subscription (shop_id, monthly_amount) values (tests.id('x'), 100);
insert into public.app_setting (key, value) values ('x', '1');
insert into public.size_template (id, name, "values", owner_shop_id) values (tests.id('x'), 'X', '{S}', tests.id('x'));
insert into public.catalog_node (id, shop_id, node_type, name, depth) values (tests.id('x'), tests.id('x'), 'product', 'X', 1);
insert into public.product_details (node_id, unit, variant_mode) values (tests.id('x'), 'pack', 'size');
insert into public.size_variant (id, product_node_id, size_template_id, label, mrp, selling_price)
  values (tests.id('x'), tests.id('x'), tests.id('x'), 'S', 100, 100);
insert into public.weight_config (product_node_id, unit, price_per_unit, min_qty, max_qty) values (tests.id('x'), 'kg', 100, 1, 2);
insert into public."order" (id, idempotency_key, shop_id, customer_id, items_total, delivery_fee, grand_total,
    payment_method, delivery_address_snapshot, accept_deadline)
  values (tests.id('x'), tests.id('x'), tests.id('x'), tests.id('customer_2'), 100, 0, 100, 'cash',
    '{"address": "9 Test Lane"}', now());
insert into public.order_item (id, order_id, node_id, name_snapshot, quantity, unit_price, line_total)
  values (tests.id('x'), tests.id('x'), tests.id('x'), 'X', 1, 100, 100);

create function pg_temp.logged(which_action text) returns table (entity text, entity_id uuid, shop_id uuid, actor_id uuid)
language sql as $$
  select entity, entity_id, shop_id, actor_id from public.activity_log where action = which_action
$$;
create function pg_temp.expected() returns table (entity text, entity_id uuid, shop_id uuid, actor_id uuid)
language sql as $$
  select e,
    case when e <> 'app_setting' then tests.id('x') end,
    case when e not in ('app_setting', 'shop_category') then tests.id('x') end,
    tests.id('owner_a')
  from unnest('{shop,shop_category,staff_member,subscription,app_setting,size_template,catalog_node,product_details,size_variant,weight_config,order,order_item}'::text[]) e
$$;
select bag_eq($$ select * from pg_temp.logged('insert') $$, $$ select * from pg_temp.expected() $$,
  'adding a row is logged for every listed table, with the shop and the person');

update public.shop_category set icon = 'x' where id = tests.id('x');
update public.shop set delivery_fee = 1 where id = tests.id('x');
update public.staff_member set receives_order_alerts = true where id = tests.id('x');
update public.subscription set payment_note = 'x' where shop_id = tests.id('x');
update public.app_setting set value = '2' where key = 'x';
update public.size_template set name = 'Y' where id = tests.id('x');
update public.catalog_node set is_hidden = true where id = tests.id('x');
update public.product_details set in_stock = false where node_id = tests.id('x');
update public.size_variant set selling_price = 90 where id = tests.id('x');
update public.weight_config set price_per_unit = 90 where product_node_id = tests.id('x');
update public."order" set status = 'accepted' where id = tests.id('x');
update public.order_item set removed_by_seller = true where id = tests.id('x');
select bag_eq($$ select * from pg_temp.logged('update') $$, $$ select * from pg_temp.expected() $$,
  'changing a row is logged for every listed table');

delete from public.order_item where id = tests.id('x');
delete from public.order_event where order_id = tests.id('x');
delete from public."order" where id = tests.id('x');
delete from public.product_details where node_id = tests.id('x');
delete from public.catalog_node where id = tests.id('x');
delete from public.size_template where id = tests.id('x');
delete from public.app_setting where key = 'x';
delete from public.subscription where shop_id = tests.id('x');
delete from public.staff_member where id = tests.id('x');
select bag_eq(
  $$ select * from pg_temp.logged('delete') $$,
  $$ select * from pg_temp.expected() where entity not in ('shop', 'shop_category') $$,
  'deleting a row is logged, and the sizes and weights that go with a product keep their shop');
select is_empty($$ select 1 from public.activity_log l where l::text like '%9 Test Lane%' $$,
  'the address on an order stays out of the log');
delete from public.activity_log where shop_id = tests.id('x');
delete from public.shop where id = tests.id('x');
delete from public.shop_category where id = tests.id('x');
select bag_eq($$ select entity, entity_id, shop_id, before ->> 'name' from public.activity_log where action = 'delete' $$,
  $$ values ('shop', tests.id('x'), null::uuid, 'X'), ('shop_category', tests.id('x'), null, 'X'), ('app_setting', null, null, null) $$,
  'deleting a shop or a category is logged too');

-- What a log row says -----------------------------------------------------------

delete from public.activity_log;
select tests.act_as('manager_a');
update public.weight_config set price_per_unit = 13000 where product_node_id = tests.id('apples');
select results_eq(
  $$ select actor_id, before ->> 'price_per_unit', after ->> 'price_per_unit' from public.activity_log $$,
  $$ values (tests.id('manager_a'), '12000', '13000') $$, 'a price change shows who, the old price and the new one');
update public.weight_config set price_per_unit = 13000 where product_node_id = tests.id('apples');
select is((select count(*) from public.activity_log), 1::bigint, 'saving without a change is not logged');
update public.catalog_node set depth = 3 where id = tests.id('apples');
select is((select count(*) from public.activity_log), 1::bigint, 'a new depth after a move higher up is not logged');

select tests.login('owner_a');
update public.shop set delivery_fee = 2500 where id = tests.id('shop_a');
select results_eq(
  $$ select actor_id, after ->> 'delivery_fee' from public.activity_log where entity = 'shop' $$,
  $$ values (tests.id('owner_a'), '2500') $$, 'a change made straight through the API is logged with the signed-in user');
select tests.logout();

delete from public.activity_log;
update public."order" set status = 'delivered', payment_method_recorded = 'cash' where id = tests.id('order_2');
delete from public.product_details where node_id = tests.id('bread');
delete from public.catalog_node where id = tests.id('bread');
select is_empty($$ select 1 from public.activity_log where entity = 'order_item' $$,
  'deleting a product does not fill the log with its past orders');
select is((select node_id from public.order_item where id = tests.id('item_2')), null, 'though those orders do let go of it');

-- Order history ------------------------------------------------------------------

select results_eq($$ select from_status, to_status, actor_id from public.order_event where order_id = tests.id('order_1') $$,
  $$ values (null::public.order_status, 'new'::public.order_status, null::uuid) $$, 'placing an order starts its history');
delete from public.order_event;
select tests.act_as('handler_a');
update public."order" set status = 'accepted' where id = tests.id('order_1');
select results_eq($$ select order_id, from_status, to_status, actor_id from public.order_event $$,
  $$ values (tests.id('order_1'), 'new'::public.order_status, 'accepted'::public.order_status, tests.id('handler_a')) $$,
  'a status change is added to the history with the person who made it');
update public."order" set items_total = 11000, grand_total = 11000 where id = tests.id('order_1');
update public."order" set status = 'accepted' where id = tests.id('order_1');
select is((select count(*) from public.order_event), 1::bigint, 'other changes to an order are not status changes');
select tests.logout();
update public."order" set status = 'cancelled', cancelled_by = 'system' where id = tests.id('order_3');
select results_eq($$ select to_status, actor_id from public.order_event where order_id = tests.id('order_3') $$,
  $$ values ('cancelled'::public.order_status, null::uuid) $$, 'a change by the timeout job has no person');
select is_empty(
  $$ select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private') and p.prosecdef
       and not coalesce(p.proconfig, '{}') @> array['search_path=""'] $$,
  'every function that runs with extra rights has a fixed search path');

select * from finish();
rollback;
