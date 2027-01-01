-- Issue #95, part 3: a shop chooses from Ezyo's list, and fills in the prices.
begin;
\ir fixtures.psql
select plan(58);
grant execute on all functions in schema tests to authenticated, anon;

-- The list: Meat (with a photo) > Mutton > Curry cut, Chops; Eggs; Ghee with an MRP; Shirt in
-- sizes; and a draft.
create function tests.item(key text, parent text, details jsonb, photo text default null) returns void
language sql as $$
  select public.add_list_item(tests.id('groceries'), tests.id(parent), key, details,
    array_remove(array[photo], null), tests.id('l ' || key));
$$;
create function tests.kg() returns jsonb language sql immutable as
  $$ select '{"unit": "kg", "variant_mode": "weight", "min_qty": 0.5, "max_qty": 5, "step": 0.25}'::jsonb $$;
select tests.login('admin');
select public.add_list_category(tests.id('groceries'), null, 'Meat', 'ezyo/meat.jpg', tests.id('l Meat'));
select public.add_list_category(tests.id('groceries'), tests.id('l Meat'), 'Mutton', null, tests.id('l Mutton'));
select public.add_list_category(tests.id('groceries'), null, 'Nothing published', null, tests.id('l Nothing'));
select tests.item('Curry cut', 'l Mutton', tests.kg());
select tests.item('Chops', 'l Mutton', tests.kg(), 'ezyo/chops.jpg');
select tests.item('Eggs', null, '{"unit": "pack", "variant_mode": "none"}');
select tests.item('Ghee', null, '{"unit": "jar", "variant_mode": "none", "mrp": 65000, "brand": "Farm"}');
select tests.item('Shirt', null, jsonb_build_object('unit', 'piece', 'variant_mode', 'size',
  'size_template_id', tests.id('preset'), 'sizes', '["500g", "1kg"]'::jsonb));
select tests.item('Draft', 'l Nothing', tests.kg());
select tests.logout();
update public.list_node set published_at = now() - interval '1 hour'
where shop_category_id = tests.id('groceries') and node_type = 'product' and name <> 'Draft';

create function tests.level(shop text, parent text default null) returns table (name text, available int, in_shop int)
language sql as $$
  select n ->> 'name', (n ->> 'available')::int, (n ->> 'in_shop')::int
  from jsonb_array_elements(public.list_for_shop(tests.id(shop), tests.id(parent)) -> 'nodes') n;
$$;
create function tests.fill(shop text, with_all boolean, ticks jsonb default '{}', at timestamptz default now()) returns text
language sql as $$ select public.fill_shop(tests.id(shop), with_all, ticks, at)::text $$;
create function tests.waiting(shop text) returns text language sql security definer as $$
  select string_agg(name, ', ' order by sort_order) from public.waiting_item where shop_id = tests.id(shop) $$;
create function tests.price(key text, price int) returns text language sql security definer as $$
  select format('select public.price_waiting_item(%L, %L)', (select id from public.waiting_item where name = key), price) $$;

-- Who may do it --------------------------------------------------------------------------------------

select is(tests.who_can($$ select public.list_for_shop(tests.id('shop_a')) $$),
  'admin catalogue_a manager_a owner_a', 'the people who edit products and Ezyo see the list');
select is(tests.who_can($$ select public.fill_shop(tests.id('shop_a'), true, '{}', now()) $$),
  'admin catalogue_a manager_a owner_a', 'and fill the shop');
select is(tests.who_can($$ select 1 from public.add_product(tests.id('shop_a'), null, 'X', 'piece', 100) $$),
  'catalogue_a manager_a owner_a', 'a Super Admin still adds no products of their own to a shop');

-- Looking -------------------------------------------------------------------------------------------------

select tests.login('owner_b');
select results_eq($$ select * from tests.level('shop_b') $$,
  $$ values ('Meat', 2, 0), ('Eggs', 1, 0), ('Ghee', 1, 0), ('Shirt', 1, 0) $$, 'the top level, without drafts');
select results_eq($$ select * from tests.level('shop_b', 'l Mutton') $$,
  $$ values ('Curry cut', 1, 0), ('Chops', 1, 0) $$, 'the items of a category');
select is(public.list_for_shop(tests.id('shop_b')) ->> 'is_empty', 'false', 'shop B has products');
select is(public.list_for_shop(tests.id('shop_b'), null, now() - interval '2 hours') -> 'nodes', '[]',
  'what was published later is left out');
select is(tests.fill('shop_b', true, '{}', now() - interval '2 hours'), '{"added": 0, "waiting": 0}', 'also when saving');

-- Choosing -------------------------------------------------------------------------------------------------

select is(tests.fill('shop_b', false), '{"added": 0, "waiting": 0}', 'nothing ticked, nothing added');
select is(tests.fill('shop_b', false, jsonb_build_object(tests.id('l Meat'), true, tests.id('l Chops'), false)),
  '{"added": 0, "waiting": 1}', 'the nearest tick counts');
select is(tests.waiting('shop_b'), 'Curry cut', 'a category without one of its items');
select is(tests.fill('shop_b', true, jsonb_build_object(tests.id('l Eggs'), false)),
  '{"added": 1, "waiting": 2}', 'all but one, and what is there is skipped');
select is(tests.waiting('shop_b'), 'Curry cut, Chops, Shirt', 'what needs a price');
select is(tests.fill('shop_b', true, jsonb_build_object(tests.id('l Eggs'), false)),
  '{"added": 0, "waiting": 0}', 'saving twice changes nothing');
select results_eq($$ select * from tests.level('shop_b') $$,
  $$ values ('Meat', 0, 2), ('Eggs', 1, 0), ('Ghee', 0, 1), ('Shirt', 0, 1) $$, 'the list knows what is in the shop');
select tests.logout();
select results_eq($$ select d.selling_price, d.mrp, d.brand, d.unit from public.catalog_node n
    join public.product_details d on d.node_id = n.id where n.from_list_node_id = tests.id('l Ghee') $$,
  $$ values (65000, 65000, 'Farm', 'jar') $$, 'an item with an MRP is for sale at that price');
select results_eq($$ select name, image_urls[1] from public.waiting_item order by sort_order $$,
  $$ values ('Curry cut', 'ezyo/meat.jpg'), ('Chops', 'ezyo/chops.jpg'), ('Shirt', null) $$,
  'an item without a photo gets the one of its category');
select is(tests.who_can($$ select 1 from public.waiting_item $$), 'admin owner_b', 'customers and other shops see nothing of it');

-- Prices -----------------------------------------------------------------------------------------------------

select is(tests.who_can(tests.price('Chops', 100)), 'admin owner_b', 'who may fill in a price');
select is(tests.who_can(format('select public.drop_waiting_items(%L, array[%L]::uuid[])', tests.id('shop_b'), (select id from public.waiting_item where name = 'Chops'))),
  'admin owner_b', 'and who may leave it out');
select tests.login('owner_b');
select is(tests.outcome(tests.price('Chops', 0)), '422 price Enter a price above zero.', 'a price of nothing');
select is(tests.outcome(tests.price('Chops', null)), '422 price Enter a price above zero.', 'or none');
select is(tests.waiting('shop_b'), 'Curry cut, Chops, Shirt', 'and it still waits');
select tests.logout();
create table tests.chops as select id from public.waiting_item where name = 'Chops';
grant select on tests.chops to authenticated;
select tests.login('owner_b');
select is((select public.price_waiting_item(id, 40000) from tests.chops), '{"price": 40000, "moved": false}', 'a price for the chops');
select is((select public.price_waiting_item(id, 40000) from tests.chops), '{"price": 40000, "moved": false}', 'the same tap sent twice');
select is((select public.price_waiting_item(id, 80000) from tests.chops), '{"price": 40000, "moved": false}',
  'another price does not replace it unseen: the saved one comes back');
select is((select public.price_waiting_item(id, 80000, 30000) from tests.chops), '{"price": 40000, "moved": false}',
  'nor when somebody changed it meanwhile');
select is((select public.price_waiting_item(id, 90000, 40000) from tests.chops), '{"price": 90000, "moved": false}', 'a price can be corrected');
select is(tests.outcome($$ select public.price_waiting_item(id, 0, 90000) from tests.chops $$), '422 price Enter a price above zero.', 'but not to nothing');
select results_eq($$ select n.id, n.name, m.name, m.depth::int, p.name, w.price_per_unit, w.min_qty, w.max_qty, w.step
    from public.catalog_node n
    join public.catalog_node m on m.id = n.parent_id join public.catalog_node p on p.id = m.parent_id
    join public.weight_config w on w.product_node_id = n.id where n.name = 'Chops' $$,
  $$ select id, 'Chops', 'Mutton', 2, 'Meat', 90000, 0.5, 5.0, 0.25 from tests.chops $$,
  'makes one product, in its categories, at the corrected price');
select is(tests.waiting('shop_b'), 'Curry cut, Shirt', 'it does not wait any more');
select is(tests.outcome(tests.price('Shirt', 30000)), 'done', 'one price for something in sizes');
select results_eq($$ select v.label, v.selling_price from public.size_variant v join public.catalog_node n on n.id = v.product_node_id
    where n.name = 'Shirt' order by v.sort_order $$, $$ values ('500g', 30000), ('1kg', 30000) $$, 'counts for all of them');
select is((select public.price_waiting_item(n.id, 35000, 30000) ->> 'price' from public.catalog_node n where n.name = 'Shirt'), '35000', 'and so does a correction');
select is((select string_agg(v.selling_price || '/' || v.mrp, ' ') from public.size_variant v join public.catalog_node n on n.id = v.product_node_id where n.name = 'Shirt'),
  '35000/35000 35000/35000', 'of every size');

-- The seller changed things meanwhile ---------------------------------------------------------------------------

select tests.logout();
create function tests.node(key text) returns uuid language sql security definer as $$
  select id from public.catalog_node where shop_id = tests.id('shop_b') and name = key $$;
select tests.login('owner_b');
select public.edit_category(tests.node('Mutton'), 'Goat');
select public.move_node(tests.node('Goat'), null);
select is(tests.outcome(tests.price('Curry cut', 80000)), 'done', 'a renamed and moved category');
select results_eq($$ select p.name, p.parent_id from public.catalog_node n join public.catalog_node p on p.id = n.parent_id where n.name = 'Curry cut' $$,
  $$ values ('Goat', null::uuid) $$, 'is still found');
select public.delete_node(tests.node('Curry cut'));
select public.delete_node(tests.node('Chops'));
select is(tests.outcome($$ select public.add_category(tests.id('shop_b'), tests.node('Goat'), 'Special') $$), 'done', 'now it holds a category');
select is(tests.fill('shop_b', false, jsonb_build_object(tests.id('l Chops'), true)), '{"added": 0, "waiting": 1}',
  'what the shop deleted can be chosen again');
select tests.logout();
create table tests.again as select id from public.waiting_item where name = 'Chops';
grant select on tests.again to authenticated;
select tests.login('owner_b');
select is((select public.price_waiting_item(id, 90000) -> 'moved' from tests.again), 'true', 'it does not fit there, and the seller hears it');
select is((select parent_id from public.catalog_node where name = 'Chops'), null, 'it is at the top level');
select tests.fill('shop_b', false, jsonb_build_object(tests.id('l Eggs'), true));
select tests.logout();
create table tests.eggs as select id from public.waiting_item where name = 'Eggs';
grant select on tests.eggs to authenticated;
select tests.login('owner_b');
select is(tests.outcome($$ select public.drop_waiting_items(tests.id('shop_a'), array_agg(id)) from tests.eggs $$), '403 You do not have permission to do this.', 'not through another shop');
select is(tests.outcome($$ select public.drop_waiting_items(tests.id('shop_b'), array_agg(id)) from tests.eggs $$), 'done', 'leaving something out');
select is(tests.outcome($$ select public.drop_waiting_items(tests.id('shop_b'), array_agg(id)) from tests.eggs $$), 'done', 'twice is fine');
select is(tests.outcome($$ select public.price_waiting_item(id, 100) from tests.eggs $$), '404 This item no longer exists.', 'then it has no price either');
select results_eq($$ select * from tests.level('shop_b') where name = 'Eggs' $$, $$ values ('Eggs', 1, 0) $$, 'but it can be chosen again');

-- Own products are not for this -
select tests.login('admin');
select is(tests.outcome(format('select public.price_waiting_item(%L, 100)', tests.node('Goat'))), '404 This item no longer exists.', 'only for items from the list');
select tests.login('owner_b');

-- The shop keeps its copy ------------------------------------------------------------------------------------------

select tests.login('admin');
select is(tests.fill('shop_a', false, jsonb_build_object(tests.id('l Shirt'), true, tests.id('l Eggs'), true)),
  '{"added": 0, "waiting": 2}', 'a Super Admin fills shop A');
select public.edit_list_node(tests.id('l Eggs'), 'Brown eggs');
select is((select name from public.waiting_item where shop_id = tests.id('shop_a') and from_list_node_id = tests.id('l Eggs')),
  'Eggs', 'renaming it in the list does not change the shop');
select public.delete_list_node(tests.id('l Eggs'));
select is((select count(*)::int from public.waiting_item where from_list_node_id = tests.id('l Eggs')), 1, 'nor does removing it');
select tests.logout();
delete from public.size_variant where size_template_id = tests.id('preset');
delete from public.list_item where node_id = tests.id('l Shirt');
select tests.login('admin');
select is(tests.outcome($$ update public.size_template set "values" = '{500g}' where id = tests.id('preset') $$),
  '422 sizes Products still use 1kg, so that has to stay in the list.', 'a size that a waiting item has stays in its list');
select is(tests.outcome($$ select public.fill_shop(gen_random_uuid(), true, '{}', now()) $$), '404 This shop no longer exists.', 'a shop that is not there');

-- An empty shop, and the photos ---------------------------------------------------------------------------------------

select tests.logout();
insert into public.shop (id, code, owner_user_id, shop_category_id, name, lat, lng, address) values
  (tests.id('shop_c'), 'test-shop-c', tests.id('customer_1'), tests.id('groceries'), 'Shop C', 17.4, 78.4, 'C Street');
select tests.login('customer_1');
select is(public.list_for_shop(tests.id('shop_c')) ->> 'is_empty', 'true', 'a new shop has nothing');
select tests.fill('shop_c', true);
select is(public.list_for_shop(tests.id('shop_c')) ->> 'is_empty', 'false', 'and then it has');
select is((select count(*)::int from public.catalog_node where shop_id = tests.id('shop_c') and node_type = 'category'), 0,
  'no category is made before there is something in it');
select is(tests.outcome($$ select public.add_product(tests.id('shop_c'), null, 'Copy', 'piece', 100, image_urls => '{ezyo/chops.jpg}') $$),
  'done', 'a product may share a photo of Ezyo');
select matches(tests.outcome($$ select public.add_product(tests.id('shop_c'), null, 'Copy', 'piece', 100, image_urls => '{ezyo/../a.jpg}') $$),
  '^23514', 'but nothing else');
select matches(public.read_activity(shop_id => tests.id('shop_c'), type => 'products')::text, 'waiting_item',
  'the owner sees in the activity log what was chosen');

select * from finish();
rollback;
