-- Issue #4: who can read and change what. The people are in fixtures.psql.
begin;
\ir fixtures.psql
select plan(78);

-- Before login, and after login without a profile ------------------------------

select set_eq(
  $$ select t.relname::text, p.privilege
     from pg_class t, unnest('{select,insert,update,delete}'::text[]) as p (privilege)
     where t.relnamespace = 'public'::regnamespace and t.relkind in ('r', 'v', 'm', 'p')
       and (has_table_privilege('anon', t.oid, p.privilege)
         or (p.privilege <> 'delete' and has_any_column_privilege('anon', t.oid, p.privilege))) $$,
  $$ values ('catalog_node', 'select'), ('product_details', 'select'),
       ('size_variant', 'select'), ('weight_config', 'select') $$,
  'before login, only what shops sell can be read, and nothing can be changed');
select set_eq(
  $$ select proname::text from pg_proc
     where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute') $$,
  $$ values ('nearby_shops'), ('shown_shop_categories'), ('quote_cart'), ('is_visible'), ('child_kind') $$,
  'before login, only these functions can be called');
select set_eq(
  $$ select tablename::text from pg_policies
     where schemaname = 'public' and roles <> '{authenticated}' $$,
  $$ values ('catalog_node'), ('product_details'), ('size_variant'), ('weight_config') $$,
  'every other policy is for logged-in people only');
select is_empty(
  $$ select t.relname from pg_class t
     where t.relnamespace = 'public'::regnamespace and t.relkind in ('r', 'p')
       and not exists (select 1 from pg_policy p where p.polrelid = t.oid) $$,
  'every table has at least one policy');

-- Reading: orders --------------------------------------------------------------

select is(tests.who_can($$ select 1 from public."order" where id = tests.id('order_1') $$),
  'admin customer_1 handler_a manager_a owner_a',
  'an order is seen by its customer, the shop and the Super Admin, never by another customer');
select is(tests.who_can($$ select 1 from public.order_item where order_id = tests.id('order_1') $$),
  'admin customer_1 handler_a manager_a owner_a', 'order items follow the order');
select is(tests.who_can($$ select 1 from public.order_event where order_id = tests.id('order_1') $$),
  'admin customer_1 handler_a manager_a owner_a', 'order history follows the order');
select is(tests.who_can($$ select 1 from public."order" where shop_id = tests.id('shop_b') $$),
  'admin customer_2 handler_a owner_b',
  'asking for another shop''s orders returns nothing; handler_a only gets the order they placed there');

-- Reading: catalogue -----------------------------------------------------------

select is(tests.who_can($$ select 1 from public.catalog_node where id = tests.id('apples') $$),
  'admin catalogue_a customer_1 customer_2 handler_a manager_a no_boxes_a owner_a owner_b',
  'everyone with a profile sees a product that is not hidden');
select is(tests.who_can($$ select 1 from public.catalog_node where id = tests.id('secret') $$),
  'admin catalogue_a manager_a owner_a', 'a hidden category is seen only by people who edit it');
select is(tests.who_can($$ select 1 from public.catalog_node where id = tests.id('plums') $$),
  'admin catalogue_a manager_a owner_a', 'a product inside a hidden category is hidden too (R8)');
select is(tests.who_can($$ select 1 from public.product_details where node_id = tests.id('plums') $$),
  'admin catalogue_a manager_a owner_a', 'its details are hidden');
select is(tests.who_can($$ select 1 from public.weight_config where product_node_id = tests.id('plums') $$),
  'admin catalogue_a manager_a owner_a', 'its weight prices are hidden');
select is(tests.who_can($$ select 1 from public.size_variant where product_node_id = tests.id('cake') $$),
  'admin owner_b', 'the sizes of a hidden product are hidden from other shops too');
select is(tests.who_can($$ select 1 from public.size_template where id = tests.id('preset') $$),
  'admin catalogue_a customer_1 customer_2 handler_a manager_a no_boxes_a owner_a owner_b',
  'everyone with a profile reads the preset size lists');
select is(tests.who_can($$ select 1 from public.size_template where id = tests.id('list_a') $$),
  'admin catalogue_a manager_a owner_a', 'a shop''s own size list stays in the shop');

-- Reading: people --------------------------------------------------------------

select is(tests.who_can($$ select id, phone, name from public.profiles where id = tests.id('customer_1') $$),
  'admin customer_1 handler_a manager_a owner_a', 'a customer is seen by the shop they ordered from');
select is(tests.who_can($$ select id, phone, name from public.profiles where id = tests.id('customer_2') $$),
  'admin customer_2 owner_b', 'a customer is not seen by a shop they never ordered from');
select is(tests.who_can($$ select id from public.profiles where id = tests.id('catalogue_a') $$),
  'admin catalogue_a owner_a', 'an owner sees their staff');
select is(tests.who_can($$ select referred_by_shop from public.profiles $$), '',
  'nobody reads which shop referred a customer');
select is(tests.who_can($$ select firebase_uid from public.profiles $$), '',
  'nobody reads login ids');
select is(tests.who_can($$ select 1 from public.customer_address where id = tests.id('address_1') $$),
  'customer_1', 'an address book is private, even from the Super Admin');
select is(tests.who_can($$ select 1 from public.device where id = tests.id('device_1') $$),
  'customer_1', 'push tokens are private');

-- Reading: shops and platform --------------------------------------------------

select is(tests.who_can($$ select 1 from public.shop where id = tests.id('shop_a') $$),
  'admin catalogue_a customer_1 customer_2 handler_a manager_a no_boxes_a owner_a owner_b',
  'everyone with a profile reads shops');
select is(tests.who_can($$ select 1 from public.shop_category $$),
  'admin catalogue_a customer_1 customer_2 handler_a manager_a no_boxes_a owner_a owner_b',
  'everyone with a profile reads shop categories');
select is(tests.who_can($$ select 1 from public.app_setting $$),
  'admin catalogue_a customer_1 customer_2 handler_a manager_a no_boxes_a owner_a owner_b',
  'everyone with a profile reads settings');
select is(tests.who_can($$ select 1 from public.staff_member where id = tests.id('handler_a') $$),
  'admin handler_a owner_a', 'a staff row is seen by that person and the owner');
select is(tests.who_can($$ select 1 from public.subscription where shop_id = tests.id('shop_a') $$),
  'admin owner_a', 'a subscription is seen by the owner');

insert into public.activity_log (shop_id, entity, action) values
  (tests.id('shop_a'), 'fixture_a', 'update'), (null, 'fixture_platform', 'update');
select is(tests.who_can($$ select 1 from public.activity_log where entity = 'fixture_a' $$),
  'admin owner_a', 'a shop''s log is seen by its owner, not by staff');
select is(tests.who_can($$ select 1 from public.activity_log where entity = 'fixture_platform' $$),
  'admin', 'platform changes are seen by the Super Admin only');

-- Changing: tables that only functions may write ---------------------------------

select is_empty(
  $$ select t, p from unnest('{catalog_node,product_details,size_variant,weight_config,list_node,list_item,waiting_item,item_field,item_field_category,order,order_item,order_event,activity_log}'::text[]) t,
       unnest('{insert,update}'::text[]) p
     where has_any_column_privilege('authenticated', format('public.%I', t), p)
     union all
     select t, 'delete' from unnest('{catalog_node,product_details,size_variant,weight_config,list_node,list_item,waiting_item,item_field,item_field_category,order,order_item,order_event,activity_log}'::text[]) t
     where has_table_privilege('authenticated', format('public.%I', t), 'delete') $$,
  'nobody writes to the catalogue, the lists of Ezyo, orders or the log directly');

-- Changing: shops --------------------------------------------------------------

select is(tests.who_can($$ update public.shop set delivery_fee = 1000, lat = 17.5,
    opening_hours = '{"mon": [["09:00", "21:00"]]}' where id = tests.id('shop_a') $$),
  'admin owner_a', 'only the owner and the Super Admin change shop settings');
select is(tests.who_can($$ update public.shop set code = 'new-code' where id = tests.id('shop_a') $$),
  'admin', 'only the Super Admin changes a shop code');
select is(tests.who_can($$ update public.shop set name = 'New name' where id = tests.id('shop_a') $$),
  'admin', 'only the Super Admin renames a shop');
select is(tests.who_can($$ update public.shop set owner_user_id = tests.id('owner_b') where id = tests.id('shop_a') $$),
  'admin', 'only the Super Admin changes the owner');
select is(tests.who_can($$ insert into public.shop (code, owner_user_id, shop_category_id, name, lat, lng, address)
    values ('test-new', tests.id('customer_1'), tests.id('groceries'), 'New', 17, 78, 'Street') $$),
  'admin', 'only the Super Admin adds shops');
select ok(not has_table_privilege('authenticated', 'public.shop', 'delete'), 'nobody deletes a shop');
select is(tests.who_can($$ update public.subscription set status = 'active', paid_until = '2027-01-31' where shop_id = tests.id('shop_a') $$),
  'admin', 'an owner cannot mark their own subscription as active');
insert into public.shop (id, code, owner_user_id, shop_category_id, name, lat, lng, address) values
  (tests.id('shop_c'), 'test-shop-c', tests.id('owner_a'), tests.id('groceries'), 'Shop C', 17.4, 78.4, 'C Street');
select is(tests.who_can($$ insert into public.subscription (shop_id, monthly_amount) values (tests.id('shop_c'), 50000) $$),
  'admin', 'only the Super Admin starts a subscription');

select is(tests.who_can($$ select public.add_staff(tests.id('shop_a'), '+12025550108', 'manager') $$),
  'owner_a', 'only the owner adds staff');
select is(tests.who_can($$ insert into public.staff_member (shop_id, user_id, role_preset)
    values (tests.id('shop_a'), tests.id('owner_b'), 'manager') $$),
  '', 'never by id: an owner could add anyone and then read their phone number');
select is(tests.who_can($$ update public.staff_member set user_id = tests.id('owner_b') where id = tests.id('no_boxes_a') $$),
  '', 'nobody changes the person on a staff row, for the same reason');
select is(tests.who_can($$ update public.staff_member set permissions = '{"stock.edit": true}' where id = tests.id('no_boxes_a') $$),
  'owner_a', 'only the owner changes permissions, staff cannot tick their own boxes');
select is(tests.who_can($$ delete from public.staff_member where id = tests.id('no_boxes_a') $$),
  'owner_a', 'only the owner removes staff');
select is(tests.who_can($$ update public.staff_member set shop_id = tests.id('shop_b') where id = tests.id('no_boxes_a') $$),
  '', 'nobody moves a staff row to another shop');
select tests.login('owner_a');
select is((select permissions from public.add_staff(tests.id('shop_a'), '+12025550130', 'order_handler', '{"orders.view": true}')),
  '{"orders.view": true}', 'staff can be added before their first login');
select tests.logout();

-- Changing: size lists, people, platform ---------------------------------------

select is(tests.who_can($$ insert into public.size_template (name, "values", owner_shop_id)
    values ('New', '{S,M}', tests.id('shop_a')) $$),
  'catalogue_a manager_a owner_a', 'people who edit products add size lists to their shop');
select is(tests.who_can($$ update public.size_template set name = 'Changed' where id = tests.id('list_a') $$),
  'catalogue_a manager_a owner_a', 'and change them');
select is(tests.who_can($$ delete from public.size_template where id = tests.id('list_a') $$),
  'catalogue_a manager_a owner_a', 'and delete them');
select is(tests.who_can($$ insert into public.size_template (name, "values") values ('New', '{S,M}') $$),
  'admin', 'only the Super Admin adds presets');
select is(tests.who_can($$ update public.size_template set owner_shop_id = null where id = tests.id('list_a') $$),
  '', 'a shop cannot turn its list into a preset');

select is(tests.who_can($$ update public.profiles set name = 'New name' where id = tests.id('customer_1') $$),
  'customer_1', 'people change their own name');
select is(tests.who_can($$ update public.profiles set is_super_admin = true $$), '',
  'nobody makes themselves Super Admin');
select is(tests.who_can($$ update public.profiles set phone = '+12025550199' where id = tests.id('customer_1') $$), '',
  'nobody changes a phone number, because it decides which profile a login gets');
select is(tests.who_can($$ insert into public.profiles (phone, name) values ('+12025550198', 'New owner') $$),
  'admin', 'only the Super Admin adds a person by phone');
select is(tests.who_can($$ insert into public.customer_address (user_id, label, address, lat, lng)
    values (tests.id('customer_1'), 'Work', '2 Test Road', 17, 78) $$),
  'customer_1', 'people add addresses only for themselves');
select is(tests.who_can($$ select public.register_device('test-token-2') $$),
  'admin catalogue_a customer_1 customer_2 handler_a manager_a no_boxes_a owner_a owner_b',
  'everyone with a profile saves a push token');
select is(tests.who_can($$ insert into public.device (user_id, fcm_token) values (tests.id('customer_1'), 'test-token-2') $$),
  '', 'only through that function');
select is(tests.who_can($$ delete from public.device $$),
  'customer_1', 'people remove only their own devices');
select tests.login('customer_2');
select public.register_device('test-token-1');
select tests.logout();
select is((select user_id from public.device where fcm_token = 'test-token-1'), tests.id('customer_2'),
  'when someone else logs in on the same phone, its alerts go to them');
select is(tests.who_can($$ update public.app_setting set value = '20' where key = 'order_accept_timeout_min' $$),
  'admin', 'only the Super Admin changes the timeouts');
select is(tests.who_can($$ update public.shop_category set name = 'New name' where id = tests.id('groceries') $$),
  'admin', 'only the Super Admin changes shop categories');
select is(tests.who_can($$ insert into public.shop_category (name) values ('Test bakery') $$),
  'admin', 'only the Super Admin adds shop categories');
insert into public.shop_category (id, name) values (tests.id('unused'), 'Test unused');
select is(tests.who_can($$ delete from public.shop_category where id = tests.id('unused') $$),
  'admin', 'only the Super Admin deletes shop categories');

-- Photos ----------------------------------------------------------------------

select is(tests.who_can($$ insert into storage.objects (bucket_id, name)
    values ('catalogue-images', tests.id('shop_a') || '/apples.jpg') $$),
  'catalogue_a manager_a owner_a', 'people who edit products add photos to their own shop''s folder');
select is(tests.who_can($$ insert into storage.objects (bucket_id, name) values ('catalogue-images', 'apples.jpg') $$),
  '', 'a photo has to be in a shop''s folder');
insert into storage.objects (bucket_id, name) values ('catalogue-images', tests.id('shop_a') || '/plums.jpg');
select is(tests.who_can($$ select 1 from storage.objects where name = tests.id('shop_a') || '/plums.jpg' $$),
  'catalogue_a manager_a owner_a', 'they list the photos of their own shop');
set local storage.allow_delete_query = 'true'; -- the Storage API sets this when it deletes a file
-- No "where" here: with one, the list rule would hide a hole in the delete rule.
select is(tests.who_can($$ delete from storage.objects $$),
  'catalogue_a manager_a owner_a', 'and delete them, but not another shop''s');

-- First login -------------------------------------------------------------------

select tests.login('stranger');
select is((select phone from public.ensure_profile('test-shop-a')), '+12025550109', 'the first login makes a profile');
select is((select id from public.ensure_profile('test-shop-b')), (select id from public.profiles),
  'the next login returns the same profile');
select tests.logout();
select results_eq(
  $$ select referred_by_shop, is_super_admin from public.profiles where phone = '+12025550109' $$,
  $$ values (tests.id('shop_a'), false) $$, 'the shop link of the first login is kept, later ones are ignored');

insert into tests.people values ('new_owner', '+12025550120'), ('new_customer', '+12025550121'), ('no_phone', null);
insert into public.profiles (id, phone, name) values (tests.id('new_owner'), '+12025550120', 'Added by phone');
update public.shop set owner_user_id = tests.id('new_owner') where id = tests.id('shop_b');
select tests.login('new_owner');
select is((select id from public.ensure_profile()), tests.id('new_owner'),
  'someone added by phone number gets that profile at their first login');
select results_eq($$ select shop_id from public.subscription $$, $$ values (tests.id('shop_b')) $$,
  'and lands in their shop');
select tests.login('new_customer');
select is((select referred_by_shop from public.ensure_profile('no-such-shop')), null, 'an unknown shop code is ignored');

select tests.login('no_phone');
select throws_ok($$ select public.ensure_profile() $$, '42501', 'Log in with your phone number first.',
  'a login without a verified phone number gets no profile');
select tests.login('new_customer');
select is((select count(*) from public.profiles), 1::bigint, 'a new customer sees no one else');

select tests.logout();
update tests.people set phone = '+12025550131' where who = 'customer_2';
insert into tests.people values ('next_holder', '+12025550108');
select tests.login('customer_2');
select is((select phone from public.ensure_profile()), '+12025550131', 'a changed phone number is saved at the next login');
select tests.login('next_holder');
select isnt((select id from public.ensure_profile()), tests.id('customer_2'),
  'so whoever gets the old number later starts with a profile of their own');

select tests.logout();
select * from finish();
rollback;
