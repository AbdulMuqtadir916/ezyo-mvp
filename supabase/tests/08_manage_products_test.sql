-- Issue #15: editing, stock and the order of a level, as a manager of shop A.
begin;
\ir fixtures.psql
select plan(64);

-- Items in shop A by name. Names are unique in this file.
create function tests.item(item_name text) returns public.catalog_node
language sql stable security definer as $$
  select n from public.catalog_node n where n.name = item_name and n.shop_id = tests.id('shop_a')
$$;
create function tests.size(item_name text, size_label text) returns uuid
language sql stable security definer as $$
  select v.id from public.size_variant v where v.product_node_id = (tests.item(item_name)).id and v.label = size_label
$$;
-- Saves a product. extra is the end of the call, such as "unit => 'piece', selling_price => 100".
create function tests.edit(item_name text, extra text, new_name text default null) returns text
language sql as $$
  select tests.outcome(format('select public.edit_product(%L, %L, %s)',
    (tests.item(item_name)).id, coalesce(new_name, item_name), extra))
$$;
create function tests.edit_category(item_name text, extra text default '', new_name text default null) returns text
language sql as $$
  select tests.outcome(format('select public.edit_category(%L, %L %s)',
    (tests.item(item_name)).id, coalesce(new_name, item_name), extra))
$$;
create function tests.stock(item_name text, is_there boolean, size_label text default null) returns text
language sql as $$
  select tests.outcome(format('select public.set_stock(%L, %L, %L)',
    (tests.item(item_name)).id, is_there, tests.size(item_name, size_label)))
$$;
create function tests.sizes(list text, sizes text) returns text language sql as $$
  select format('unit => ''piece'', size_template_id => %L, sizes => %L', tests.id(list), sizes)
$$;
create function tests.weight(price integer) returns text language sql as $$
  select format('weight => ''{"unit": "kg", "price_per_unit": %s, "min_qty": 1, "max_qty": 5}''', price)
$$;
-- How a product is sold, in one line.
create function tests.saved(item_name text) returns text language sql stable security definer as $$
  select concat_ws(' ', d.variant_mode, d.unit, d.selling_price, d.mrp, d.brand,
    case when d.in_stock then 'in' else 'out' end,
    (select format('| %s %s %s-%s %s', w.price_per_unit, w.unit, w.min_qty, w.max_qty,
        case when w.in_stock then 'in' else 'out' end)
      from public.weight_config w where w.product_node_id = d.node_id),
    (select '| ' || string_agg(concat_ws(' ', v.label, v.selling_price, v.mrp,
        case when v.in_stock then 'in' else 'out' end), ', ' order by v.sort_order)
      from public.size_variant v where v.product_node_id = d.node_id))
  from public.product_details d where d.node_id = (tests.item(item_name)).id
$$;

insert into public.size_template (id, name, "values", owner_shop_id) values
  (tests.id('weights'), 'Weights', '{1kg,2kg}', null),
  (tests.id('list_b'), 'Shop B sizes', '{1kg}', tests.id('shop_b'));

select tests.login('manager_a');
select tests.outcome(format('select public.add_product(%L, null, ''Soap'', ''piece'', 3000, 3500)', tests.id('shop_a')));
select tests.outcome(format('select public.add_product(%L, null, ''Rice'', %s)', tests.id('shop_a'),
  tests.sizes('preset', '[{"label": "500g", "selling_price": 5000}, {"label": "1kg", "selling_price": 9000, "mrp": 10000}]')));
create temp table before as select tests.size('Rice', '500g') as small, tests.size('Rice', '1kg') as big;

-- Editing a product --------------------------------------------------------------

select is(tests.edit('Soap', 'unit => '' bar '', selling_price => 2500, mrp => 4000, brand => '' Lux ''', ' Soap bar '),
  'done', 'an edit');
select is(tests.saved('Soap bar'), 'none bar 2500 4000 Lux in', 'saves everything in the form');
select results_eq($$ select sort_order, is_hidden from public.catalog_node where name = 'Soap bar' $$,
  $$ values (3, false) $$, 'and leaves the item where it was');
select is(tests.edit('Soap bar', 'unit => ''bar'', selling_price => 2500', 'Soap'), 'done', 'a field that is left out');
select is(tests.saved('Soap'), 'none bar 2500 in', 'is emptied');
select is(tests.edit('Soap', 'unit => ''bar'', selling_price => 5000, mrp => 4000'), 'done', 'a price above the MRP is up to the shop');
select is(tests.stock('Soap', false), 'done', 'someone marks it out of stock');
select is(tests.edit('Soap', 'unit => ''bar'', selling_price => 2600'), 'done', 'while the form was open');
select is(tests.saved('Soap'), 'none bar 2600 out', 'an edit does not change the stock');

select is(tests.edit('Rice', tests.sizes('preset', '[{"label": "1kg", "selling_price": 9500}, {"label": "500g", "selling_price": 5500}]')),
  'done', 'new prices for sizes, in another order');
select is(tests.saved('Rice'), 'size piece in | 1kg 9500 9500 in, 500g 5500 5500 in', 'are saved');
select results_eq($$ select tests.size('Rice', '500g'), tests.size('Rice', '1kg') $$, $$ select small, big from before $$,
  'and a size stays the same size, so orders still find it');
select tests.stock('Rice', false, '1kg');
select is(tests.edit('Rice', tests.sizes('preset', '[{"label": "1kg", "selling_price": 9500, "in_stock": true}]')), 'done',
  'one size less');
select is(tests.saved('Rice'), 'size piece in | 1kg 9500 9500 out', 'and the size that ran out is still out of stock');
select is(tests.edit('Rice', tests.sizes('weights', '[{"label": "1kg", "selling_price": 9500}, {"label": "2kg", "selling_price": 18000}]')),
  'done', 'another list');
select is(tests.saved('Rice'), 'size piece in | 1kg 9500 9500 out, 2kg 18000 18000 in', 'keeps the size they share, and a new size is in stock');
select is(tests.size('Rice', '1kg'), (select big from before), 'which is still the same one');

select is(tests.edit('Rice', tests.weight(9000)), 'done', 'from sizes to weight');
select is(tests.saved('Rice'), 'weight kg in | 9000 kg 1.000-5.000 in', 'the sizes are gone');
select is(tests.edit('Rice', tests.weight(9100)), 'done', 'another price by weight');
select is(tests.saved('Rice'), 'weight kg in | 9100 kg 1.000-5.000 in', 'is saved');
select is(tests.edit('Rice', 'unit => ''bag'', selling_price => 40000'), 'done', 'from weight to one price');
select is(tests.saved('Rice'), 'none bag 40000 in', 'the weight is gone');
select is(tests.edit('Soap', tests.weight(500)), 'done', 'from one price to weight');
select is(tests.saved('Soap'), 'weight kg out | 500 kg 1.000-5.000 out', 'what was out of stock stays out of stock');

select is(tests.edit('Rice', tests.sizes('list_b', '[{"label": "1kg", "selling_price": 100}]')),
  '404 This size list no longer exists.', 'the size list of another shop cannot be used');
select is(tests.edit('Rice', tests.sizes('preset', '[]')), '422 sizes Tick at least one size.', 'sizes follow the rules for a new product');
select alike(tests.edit('Rice', 'unit => ''bag'', selling_price => 1', '  '), '23514%', 'a name is needed');
select alike(tests.edit('Rice', format('unit => ''bag'', selling_price => 1, image_urls => %L', array[tests.id('shop_b') || '/a.jpg'])),
  '23514%', 'a photo has to be from this shop');
select is(tests.saved('Rice'), 'none bag 40000 in', 'an edit that is refused changes nothing');
select is(tests.outcome($$ select public.edit_product(tests.id('gone'), 'Gone', 'piece', 100) $$),
  '404 This item no longer exists.', 'someone else deleted it');

-- While an order is open -----------------------------------------------------------

select tests.outcome(format('select public.add_product(%L, null, ''Shirt'', %s)', tests.id('shop_a'),
  tests.sizes('list_a', '[{"label": "Small", "selling_price": 100}, {"label": "Big", "selling_price": 200}]')));
select tests.logout();
insert into public.order_item (id, order_id, node_id, size_variant_id, name_snapshot, quantity, unit_price, line_total) values
  (tests.id('item_shirt'), tests.id('order_1'), (tests.item('Shirt')).id, tests.size('Shirt', 'Big'), 'Shirt, Big', 1, 200, 200);
select tests.login('manager_a');

select is(tests.edit('Shirt', tests.sizes('list_a', '[{"label": "Small", "selling_price": 110}, {"label": "Big", "selling_price": 220}]'), 'Cotton shirt'),
  'done', 'the name and the prices may change');
select is(tests.edit('Cotton shirt', tests.sizes('list_a', '[{"label": "Small", "selling_price": 110}]')),
  '422 R5 Size Big has open orders, so it can''t be removed yet. Mark it out of stock instead.', 'the size in the order has to stay');
select is(tests.edit('Cotton shirt', 'unit => ''piece'', selling_price => 100'),
  '422 R5 This product has open orders, so it can''t switch between one price, sizes and weight yet.', 'and so does the way it is sold');
select is(tests.edit_category('Cotton shirt'), '422 R5 This product has open orders.', 'R5: it cannot become a category');
select is(tests.edit('Cotton shirt', tests.sizes('list_a', '[{"label": "Big", "selling_price": 220}]')), 'done', 'another size may go');
select is(tests.stock('Cotton shirt', false, 'Big'), 'done', 'and the size can be marked out of stock');
select tests.logout();
select is((select unit_price from public.order_item where id = tests.id('item_shirt')), 200, 'the order keeps its own price');
update public.order_item set removed_by_seller = true where id = tests.id('item_shirt');
select tests.login('manager_a');
select is(tests.edit('Cotton shirt', 'unit => ''piece'', selling_price => 100'), 'done', 'a line the seller removed does not count');

-- Between category and product --------------------------------------------------------

select is(tests.edit_category('Fruit', format(', %L', tests.id('shop_a') || '/fruit.jpg'), ' Fresh fruit '), 'done', 'edit a category');
select results_eq($$ select image_urls, node_type::text from public.catalog_node where name = 'Fresh fruit' $$,
  $$ values (array[tests.id('shop_a') || '/fruit.jpg'], 'category') $$, 'its name and photo are saved');
select is(tests.edit_category('Fresh fruit', '', 'Fruit'), 'done', 'without a photo');
select is((tests.item('Fruit')).image_urls, '{}', 'the photo is gone');
select is(tests.edit('Fruit', 'unit => ''piece'', selling_price => 100'), '422 R6 Empty this category first.', 'R6: a category with items stays one');
select tests.outcome(format('select public.add_category(%L, null, ''Box'')', tests.id('shop_a')));
select is(tests.edit('Box', 'unit => ''piece'', selling_price => 100'), 'done', 'R6: an empty one can be saved as a product');
select is(tests.saved('Box'), 'none piece 100 in', 'with its price, and in stock');
select is(tests.edit_category('Box', format(', %L', tests.id('shop_a') || '/box.jpg'), 'Boxes'), 'done', 'and back');
select is(tests.saved('Boxes'), null, 'without the price');
select tests.outcome(format('select public.add_product(%L, %L, ''Pears'', ''piece'', 100)', tests.id('shop_a'), tests.id('fruit')));
select is(tests.edit_category('Pears'), '422 R2 This category holds products. Add a new sub-category elsewhere or move the products first.',
  'R2: a product among products cannot be saved as a category');

-- Stock --------------------------------------------------------------------------------

select tests.outcome(format('select public.add_product(%L, null, ''Shoe'', %s)', tests.id('shop_a'),
  tests.sizes('list_a', '[{"label": "Small", "selling_price": 100}, {"label": "Big", "selling_price": 200}]')));
select is(tests.stock('Shoe', false, 'Small'), 'done', 'one size runs out');
select is(tests.saved('Shoe'), 'size piece in | Small 100 100 out, Big 200 200 in', 'only that size changes');
select tests.stock('Shoe', false);
select tests.stock('Shoe', true);
select is(tests.saved('Shoe'), 'size piece in | Small 100 100 out, Big 200 200 in',
  'the product went out and came back, and the size is still out of stock');
select is(tests.stock('Plums', false), 'done', 'a product by weight');
select is(tests.saved('Plums'), 'weight kg out | 20000 kg 0.500-5.000 out', 'is out of stock in both places');
select is(tests.stock('Fruit', false), '404 This product no longer exists.', 'a category has no stock');
select is(tests.outcome(format('select public.set_stock(%L, false, %L)', (tests.item('Plums')).id, tests.size('Shoe', 'Big'))),
  '404 This size no longer exists.', 'a size belongs to its product');

-- The order of a level -------------------------------------------------------------------

select tests.logout();
create function tests.level(parent uuid) returns text language sql stable security definer as $$
  select string_agg(n.name, ' ' order by n.sort_order) from public.catalog_node n
  where n.shop_id = tests.id('shop_a') and n.parent_id is not distinct from parent
$$;
create function tests.reorder(names text[], parent uuid default null) returns text language sql as $$
  select tests.outcome(format('select public.reorder_level(%L, %L, %L)', tests.id('shop_a'), parent,
    array(select (tests.item(x.name)).id from unnest(names) with ordinality as x (name, place) order by x.place)))
$$;
update public.catalog_node set name = 'Shirt' where name = 'Cotton shirt';
select tests.login('manager_a');
select is(tests.level(null), 'Fruit Secret Soap Rice Shirt Boxes Shoe', 'the top level as it was made');
select is(tests.reorder(array['Fruit', 'Secret', 'Rice', 'Soap', 'Shirt', 'Boxes', 'Shoe']), 'done', 'move one item up');
select is(tests.level(null), 'Fruit Secret Rice Soap Shirt Boxes Shoe', 'the new order is saved');
select tests.logout();
select is((select count(*) from public.activity_log
    where entity = 'catalog_node' and before ->> 'sort_order' <> after ->> 'sort_order'), 2::bigint,
  'only the items that changed place are in the log');
select tests.login('manager_a');
select is(tests.reorder(array['Shoe', 'Apples', 'Soap']), 'done', 'someone added items meanwhile, and one is in another category now');
select is(tests.level(null) || ' / ' || tests.level(tests.id('fruit')), 'Shoe Soap Fruit Secret Rice Shirt Boxes / Apples Pears',
  'the rest follows in its old order, and other levels stay as they are');

-- Who may do this ---------------------------------------------------------------------------

select tests.logout();
update public.staff_member set permissions = '{"stock.edit": true}' where user_id = tests.id('no_boxes_a');
update public.staff_member set permissions = '{"catalogue.edit": true}' where user_id = tests.id('handler_a');
create temp table calls as select unnest(array[
  $$ select public.edit_category(tests.id('fruit'), 'New') $$,
  $$ select public.edit_product(tests.id('plums'), 'New', 'piece', 100) $$,
  $$ select public.reorder_level(tests.id('shop_a'), null, '{}') $$
]) as call;
select is_empty($$ select call, tests.who_can(call) from calls where tests.who_can(call) <> 'catalogue_a handler_a manager_a owner_a' $$,
  'only the owner and staff with catalogue.edit can edit or reorder');
select is(tests.who_can($$ select public.set_stock(tests.id('plums'), false) $$), 'catalogue_a manager_a no_boxes_a owner_a',
  'and only the owner and staff with stock.edit can change the stock');

select * from finish();
rollback;
