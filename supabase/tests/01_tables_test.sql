-- Issue #3: the tables in docs/04-data-model.md exist and refuse bad data.
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

-- What docs/04 lists ---------------------------------------------------------

select set_has(
  $$ select table_name::text, column_name::text
     from information_schema.columns where table_schema = 'public' $$,
  $$ select t, unnest(string_to_array(c, ' ')) from (values
    ('profiles', 'id firebase_uid phone name is_super_admin referred_by_shop'),
    ('customer_address', 'id user_id label address landmark lat lng'),
    ('shop_category', 'id name icon image_url sort_order is_hidden find_words'),
    ('shop', 'id code owner_user_id shop_category_id name lat lng address opening_hours delivery_radius_km min_order_value delivery_fee free_delivery_above accepted_payment_methods upi_phone upi_id upi_qr_url'),
    ('catalog_node', 'id shop_id parent_id node_type name image_urls sort_order is_hidden depth from_list_node_id'),
    ('product_details', 'node_id brand unit mrp selling_price in_stock variant_mode'),
    ('size_template', 'id name values owner_shop_id linked_shop_category_ids'),
    ('size_variant', 'id product_node_id size_template_id label mrp selling_price in_stock stock_count image_url sort_order'),
    ('weight_config', 'product_node_id unit price_per_unit mrp_per_unit min_qty max_qty step in_stock'),
    ('list_node', 'id shop_category_id parent_id node_type name image_urls sort_order depth published_at'),
    ('list_item', 'node_id shop_category_id brand unit variant_mode mrp barcode size_template_id sizes min_qty max_qty step'),
    ('waiting_item', 'id shop_id from_list_node_id path name image_urls brand unit variant_mode size_template_id sizes min_qty max_qty step sort_order created_at'),
    ('item_field', 'id code name help_text field_type choices retired_choices for_all_shops show_to_customers sort_order archived_at'),
    ('item_field_category', 'field_id shop_category_id'),
    ('order', 'id idempotency_key shop_id customer_id status items_total delivery_fee grand_total payment_method payment_method_recorded reject_reason cancel_reason cancelled_by fulfilment delivery_address_snapshot created_at accept_deadline confirm_deadline'),
    ('order_item', 'id order_id node_id size_variant_id quantity ordered_weight actual_weight name_snapshot unit_price line_total removed_by_seller'),
    ('order_event', 'id order_id from_status to_status actor_id created_at'),
    ('staff_member', 'id shop_id user_id role_preset permissions receives_order_alerts'),
    ('subscription', 'shop_id status paid_until monthly_amount owner_marked_paid_at confirmed_by payment_note'),
    ('activity_log', 'id shop_id actor_id entity entity_id action before after created_at'),
    ('device', 'id user_id fcm_token created_at last_seen_at'),
    ('app_setting', 'key value')
  ) as doc (t, c) $$,
  'every table and column in docs/04 exists'
);

select is_empty(
  $$ select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')
       and not relrowsecurity $$,
  'every table has row-level security switched on'
);

select set_eq(
  $$ select key, value from public.app_setting where key like '%_timeout_min' $$,
  $$ values ('order_accept_timeout_min', '15'), ('customer_confirm_timeout_min', '10') $$,
  'the two order timeouts start at 15 and 10 minutes'
);

select is_empty(
  $$ select table_name, column_name from information_schema.columns
     where table_schema = 'public'
       and column_name ~ '(price|mrp|total|fee|amount|min_order_value|free_delivery_above)'
       and data_type <> 'integer' $$,
  'every money column is an integer (paise)'
);

select is_empty(
  $$ select table_name, column_name from information_schema.columns
     where table_schema = 'public' and column_name ~ '(^id|_id)$'
       and column_name not in ('upi_id') and data_type <> 'uuid' $$,
  'every id is a UUID'
);

-- A small shop to try things on ----------------------------------------------

insert into public.profiles (id, phone) values
  ('00000000-0000-4000-8000-000000000001', '+12025550181'),
  ('00000000-0000-4000-8000-000000000002', '+12025550182');
insert into public.shop_category (id, name) values
  ('00000000-0000-4000-8000-0000000000c1', 'Test category');
insert into public.shop (id, code, owner_user_id, shop_category_id, name, lat, lng, address) values
  ('00000000-0000-4000-8000-0000000000a1', 'test-shop-one', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-0000000000c1', 'Shop one', 17.4, 78.4, 'One Street'),
  ('00000000-0000-4000-8000-0000000000a2', 'test-shop-two', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-0000000000c1', 'Shop two', 17.4, 78.4, 'Two Street');
insert into public.catalog_node (id, shop_id, parent_id, node_type, name, depth) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', null, 'category', 'Holds categories', 1),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b1', 'category', 'Holds products', 2),
  ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b2', 'product', 'Tomatoes', 3),
  ('00000000-0000-4000-8000-0000000000b4', '00000000-0000-4000-8000-0000000000a1', null, 'category', 'Empty', 1);
insert into public.product_details (node_id, unit, variant_mode) values
  ('00000000-0000-4000-8000-0000000000b3', 'kg', 'weight');

create function pg_temp.new_order(
  key text, status public.order_status default 'new', total integer default 12000,
  paid public.payment_method default null, reason text default null, order_id text default null
) returns void language sql as $$
  insert into public."order" (id, idempotency_key, shop_id, customer_id, status, items_total,
    delivery_fee, grand_total, payment_method, payment_method_recorded, reject_reason,
    delivery_address_snapshot, accept_deadline)
  values (coalesce(order_id, key)::uuid, key::uuid, '00000000-0000-4000-8000-0000000000a1',
    '00000000-0000-4000-8000-000000000002', status, 10000, 2000, total, 'cash', paid, reason,
    '{}', now());
$$;

-- Shop -----------------------------------------------------------------------

select throws_ok(
  $$ update public.shop set code = 'Krishna Stores' where code = 'test-shop-one' $$,
  '23514', null, 'a shop code cannot have spaces or capitals');
select lives_ok(
  $$ update public.shop set code = 'krishna-stores-2' where code = 'test-shop-one' $$,
  'a shop code can be readable words');
select throws_ok(
  $$ update public.shop set code = 'krishna-stores-2' where code = 'test-shop-two' $$,
  '23505', null, 'two shops cannot share a code');
select lives_ok(
  $$ update public.shop set opening_hours = '{"mon": [["09:00", "13:00"], ["16:00", "21:30"]], "sun": []}' $$,
  'a shop can open twice in a day');
select throws_ok(
  $$ update public.shop set opening_hours = '{"mon": [["9am", "9pm"]]}' $$,
  '23514', null, 'opening hours have to be HH:MM');
select throws_ok(
  $$ update public.shop set opening_hours = '{"monday": [["09:00", "21:00"]]}' $$,
  '23514', null, 'opening hours refuse an unknown day');
select throws_ok(
  $$ update public.shop set accepted_payment_methods = '{cash,upi}', upi_id = ' ' $$,
  '23514', null, 'accepting UPI needs a phone number, a UPI ID or a QR code');
select lives_ok(
  $$ update public.shop set accepted_payment_methods = '{cash,upi}', upi_qr_url = id || '/upi/code.png' $$,
  'a QR code alone is enough');
select throws_ok(
  $$ update public.shop set accepted_payment_methods = '{NULL}' $$,
  '23514', null, 'an empty payment method is refused');
select throws_ok(
  $$ update public.app_setting set value = '0' where key = 'order_accept_timeout_min' $$,
  '23514', null, 'a timeout cannot be zero');
select throws_ok(
  $$ insert into public.profiles (phone) values ('98765 43210') $$,
  '23514', null, 'a phone number needs its country code');

-- Staff ----------------------------------------------------------------------

create function pg_temp.new_staff(permissions jsonb) returns void language sql as $$
  insert into public.staff_member (shop_id, user_id, role_preset, permissions)
  values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000002',
    'order_handler', permissions);
$$;
select throws_ok(
  $$ select pg_temp.new_staff('{"orders.veiw": true}') $$,
  '23514', null, 'a permission that does not exist is refused');
select throws_ok(
  $$ select pg_temp.new_staff('{"orders.view": "yes"}') $$,
  '23514', null, 'a permission is on or off, nothing else');
select throws_ok(
  $$ select pg_temp.new_staff('{"orders.accept": true}') $$,
  '23514', null, 'accepting orders needs permission to view them');
select lives_ok(
  $$ select pg_temp.new_staff('{"orders.view": true, "orders.accept": true, "stock.edit": false}') $$,
  'a staff member with valid tick boxes is saved');
select throws_ok(
  $$ select pg_temp.new_staff('{}') $$,
  '23505', null, 'a person is staff in one shop only once');

-- Catalogue ------------------------------------------------------------------

select is(public.child_kind(n), 'categories', 'child_kind: a category holding categories')
  from public.catalog_node n where n.id = '00000000-0000-4000-8000-0000000000b1';
select is(public.child_kind(n), 'products', 'child_kind: a category holding products')
  from public.catalog_node n where n.id = '00000000-0000-4000-8000-0000000000b2';
select is(public.child_kind(n), 'empty', 'child_kind: a category holding nothing')
  from public.catalog_node n where n.id = '00000000-0000-4000-8000-0000000000b4';

select throws_ok(
  $$ insert into public.catalog_node (shop_id, parent_id, node_type, name, depth) values
    ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000b4', 'category', 'Stray', 2) $$,
  '23503', null, 'an item cannot sit inside another shop''s category');
insert into public.catalog_node (id, shop_id, parent_id, node_type, name, depth) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a1', null, 'category', 'Level 1', 1),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000e1', 'category', 'Level 2', 2),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000e2', 'category', 'Level 3', 3),
  ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000e3', 'category', 'Level 4', 4),
  ('00000000-0000-4000-8000-0000000000e5', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000e4', 'category', 'Level 5', 5);
select throws_ok(
  $$ insert into public.catalog_node (shop_id, parent_id, node_type, name, depth) values
    ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000e5', 'category', 'Too deep', 6) $$,
  '23514', null, 'a sixth level of categories is refused');
select lives_ok(
  $$ insert into public.catalog_node (shop_id, parent_id, node_type, name, depth) values
    ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000e5', 'product', 'In a level-5 category', 6) $$,
  'a product inside a level-5 category is allowed');
select throws_ok(
  $$ update public.catalog_node set image_urls = array[shop_id || '/a.jpg', shop_id || '/b.jpg'] where name = 'Empty' $$,
  '23514', null, 'a category has one image at most');
select throws_ok(
  $$ insert into public.product_details (node_id, unit) values
    ('00000000-0000-4000-8000-0000000000b4', 'pack') $$,
  '23514', null, 'a product without sizes or weight needs a price');
select throws_ok(
  $$ update public.product_details set selling_price = 500 $$,
  '23514', null, 'a product sold by weight has no price of its own');

-- Orders ---------------------------------------------------------------------

select lives_ok(
  $$ select pg_temp.new_order('00000000-0000-4000-8000-0000000000d1') $$,
  'an order whose total adds up is saved');
select throws_ok(
  $$ select pg_temp.new_order('00000000-0000-4000-8000-0000000000d1', order_id => '00000000-0000-4000-8000-0000000000d9') $$,
  '23505', null, 'the same idempotency key cannot make a second order');
select throws_ok(
  $$ select pg_temp.new_order('00000000-0000-4000-8000-0000000000d2', total => 11999) $$,
  '23514', null, 'the grand total has to be items plus delivery');
select throws_ok(
  $$ select pg_temp.new_order('00000000-0000-4000-8000-0000000000d3', 'delivered') $$,
  '23514', null, 'Delivered needs a recorded payment');
select throws_ok(
  $$ select pg_temp.new_order('00000000-0000-4000-8000-0000000000d4', 'rejected', reason => ' ') $$,
  '23514', null, 'Rejected needs a reason');

select throws_ok(
  $$ insert into public.order_item (order_id, name_snapshot, quantity, ordered_weight, unit_price, line_total) values
    ('00000000-0000-4000-8000-0000000000d1', 'Both', 1, 1, 100, 100) $$,
  '23514', null, 'a line is counted or weighed, never both');
insert into public.order_item (order_id, node_id, name_snapshot, ordered_weight, unit_price, line_total) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000b3', 'Tomatoes', 2, 5000, 10000);
select lives_ok(
  $$ update public.order_item set actual_weight = 2.2 $$,
  'an actual weight 10% over is allowed');
select throws_ok(
  $$ update public.order_item set actual_weight = 2.21 $$,
  '23514', null, 'an actual weight more than 10% over is refused');
select throws_ok(
  $$ update public.order_item set actual_weight = 1.79 $$,
  '23514', null, 'an actual weight more than 10% under is refused');

delete from public.product_details where node_id = '00000000-0000-4000-8000-0000000000b3';
delete from public.catalog_node where id = '00000000-0000-4000-8000-0000000000b3';
select results_eq(
  $$ select node_id, name_snapshot, line_total from public.order_item $$,
  $$ values (null::uuid, 'Tomatoes', 10000) $$,
  'deleting a product keeps the name and price on its past orders');

select throws_ok(
  $$ update public."order" set status = 'cancelled', cancelled_by = 'staff', cancel_reason = ' ' $$,
  '23514', null, 'staff need a reason to cancel');
select lives_ok(
  $$ update public."order" set status = 'cancelled', cancelled_by = 'customer' $$,
  'a customer does not');

select * from finish();
rollback;
