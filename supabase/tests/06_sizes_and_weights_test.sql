-- Issue #11: adding products in sizes and by weight, as a manager of shop A.
begin;
\ir fixtures.psql
select plan(24);

-- Adds a product to shop A. extra is the end of the call, such as "sizes => '[]'".
create function tests.add(item_name text, extra text, id uuid default gen_random_uuid()) returns text
language sql as $$
  select tests.outcome(format(
    'select public.add_product(%L, null, %L, new_id => %L, %s)', tests.id('shop_a'), item_name, id, extra))
$$;
create function tests.sizes(list text, sizes text) returns text language sql as $$
  select format('unit => ''piece'', size_template_id => %L, sizes => %L', tests.id(list), sizes)
$$;
create function tests.saved_sizes(item_name text) returns text language sql security definer as $$
  select string_agg(concat_ws(' ', v.label, v.selling_price, v.mrp, v.in_stock, v.image_url), ', ' order by v.sort_order)
  from public.size_variant v join public.catalog_node n on n.id = v.product_node_id where n.name = item_name
$$;
create function tests.saved_details(item_name text) returns text language sql security definer as $$
  select concat_ws(' ', d.variant_mode, d.unit, d.selling_price, d.mrp, d.brand, d.in_stock)
  from public.product_details d join public.catalog_node n on n.id = d.node_id where n.name = item_name
$$;
create function tests.saved_weight(item_name text) returns text language sql security definer as $$
  select concat_ws(' ', w.unit, w.price_per_unit, w.mrp_per_unit, w.min_qty, w.max_qty, w.step, w.in_stock)
  from public.weight_config w join public.catalog_node n on n.id = w.product_node_id where n.name = item_name
$$;

select tests.login('manager_a');

-- Sizes ------------------------------------------------------------------------

select is(tests.add('Rice', tests.sizes('preset',
    '[{"label": "1kg", "selling_price": 9000, "mrp": 10000}, {"label": "500g", "selling_price": 5000, "in_stock": false, "image_url": "https://example.com/500g.webp"}]'),
    tests.id('rice')), 'done', 'a product in sizes');
select is(tests.saved_sizes('Rice'), '1kg 9000 10000 t, 500g 5000 5000 f https://example.com/500g.webp',
  'the sizes keep the order they were sent in, and a size without an MRP gets its selling price');
select is(tests.saved_details('Rice'), 'size piece t', 'the product itself has no price then');
select is(tests.add('Rice', tests.sizes('preset', '[{"label": "1kg", "selling_price": 1}]'), tests.id('rice')),
  'done', 'a double tap is answered');
select is(tests.saved_sizes('Rice'), '1kg 9000 10000 t, 500g 5000 5000 f https://example.com/500g.webp',
  'and changes nothing');

select is(tests.add('Box', tests.sizes('list_a', '[{"label": "Big", "selling_price": 100}]')), 'done',
  'a size list of the shop works too');
select is(tests.add('Nothing', tests.sizes('preset', '[]')), '422 sizes Tick at least one size.', 'one size is the least');
select is(tests.add('Nothing', tests.sizes('preset', '[{"label": "7kg", "selling_price": 100}]')),
  '422 sizes Pick the sizes from the list.', 'a size has to be on the list');
select is(tests.add('Nothing', tests.sizes('preset', '[{"selling_price": 100}]')),
  '422 sizes Pick the sizes from the list.', 'and needs a label');
select alike(tests.add('Nothing', tests.sizes('preset', '[{"label": "1kg"}]')), '23502%', 'every size needs a price');
select alike(tests.add('Nothing', tests.sizes('preset', '[{"label": "1kg", "selling_price": 1}, {"label": "1kg", "selling_price": 2}]')),
  '23505%', 'the same size cannot be in it twice');
select is(tests.add('Nothing', tests.sizes('no_such_list', '[{"label": "1kg", "selling_price": 100}]')),
  '404 This size list no longer exists.', 'the list has to exist');
select alike(tests.add('Nothing', 'selling_price => 100, ' || tests.sizes('preset', '[{"label": "1kg", "selling_price": 100}]')),
  '23514%', 'a product in sizes has no price of its own');

-- Weight -----------------------------------------------------------------------

select is(tests.add('Mutton', 'brand => '' Halal '', in_stock => false, weight => ''{"unit": "kg", "price_per_unit": 80000, "mrp_per_unit": 85000, "min_qty": 0.5, "max_qty": 5, "step": 0.5}'''),
  'done', 'a product by weight');
select is(tests.saved_weight('Mutton'), 'kg 80000 85000 0.500 5.000 0.500 f', 'its prices and steps are saved');
select is(tests.saved_details('Mutton'), 'weight kg Halal f', 'the product takes its unit from the weight');
select is(tests.add('Milk', 'unit => ''piece'', weight => ''{"unit": "litre", "price_per_unit": 6000, "min_qty": 1, "max_qty": 10}'''),
  'done', 'the step and the MRP can be left out');
select is(tests.saved_weight('Milk'), 'litre 6000 1.000 10.000 0.250 t', 'the step is 0.25 then');
select alike(tests.add('Nothing', 'weight => ''{"unit": "kg", "price_per_unit": 100, "min_qty": 2, "max_qty": 1}'''),
  '23514%', 'the most cannot be less than the least');
select alike(tests.add('Nothing', 'sizes => ''[]'', weight => ''{}'''),
  '22023%', 'sizes and weight do not go together');

-- Around it --------------------------------------------------------------------

select is(tests.add('Soap', 'unit => ''piece'', selling_price => 3000, mrp => 3500'), 'done', 'one price still works');
select tests.logout();
select is((select count(*) from public.catalog_node where name = 'Nothing'), 0::bigint,
  'a product that is refused leaves nothing behind');
select results_eq(
  $$ select name from public.catalog_node where shop_id = tests.id('shop_a') and parent_id is null order by sort_order $$,
  $$ values ('Fruit'), ('Secret'), ('Rice'), ('Box'), ('Mutton'), ('Milk'), ('Soap') $$,
  'new items go to the bottom of their level');
select is(tests.who_can(format('select public.add_product(%L, null, ''Tea'', %s)', tests.id('shop_a'),
    tests.sizes('preset', '[{"label": "1kg", "selling_price": 100}]'))),
  'catalogue_a manager_a owner_a', 'only people with catalogue.edit in this shop add products');

select * from finish();
rollback;
