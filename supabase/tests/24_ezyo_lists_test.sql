-- Issue #95, part 2: Ezyo's ready-made lists, and the meat list to start with.
begin;
\ir fixtures.psql
select plan(61);
grant execute on all functions in schema tests to authenticated, anon;

-- The meat list that the migration made ----------------------------------------------------------

create function tests.meat() returns uuid
language sql stable as $$ select id from public.shop_category where name = 'Meat and fish' $$;
select is((select count(*)::int from public.list_node where shop_category_id = tests.meat() and node_type = 'product'),
  60, 'the meat list has 60 items');
select is((select count(*)::int from public.list_node where published_at is not null), 0, 'all of them are drafts');
select is((select string_agg(name, ', ' order by sort_order) from public.list_node
    where shop_category_id = tests.meat() and parent_id is null),
  'Mutton, Chicken, Beef (buffalo), Fish, Eggs', 'in five categories');

-- The other lists to start with. The drafts are counted above.

select results_eq($$ select c.name, count(*)::int from public.list_node n
    join public.shop_category c on c.id = n.shop_category_id
    where n.node_type = 'product' and c.name in ('Fruits', 'Dairy', 'Bakery') group by 1 order by 1 $$,
  $$ values ('Bakery', 53), ('Dairy', 48), ('Fruits', 55) $$, 'fruits, dairy and bakery have a list too');
select is((select count(*)::int from public.list_item i join public.shop_category c on c.id = i.shop_category_id
    where c.name in ('Fruits', 'Dairy', 'Bakery') and i.variant_mode = 'size'),
  0, 'without sizes, which would all start with the same price');
select is((select string_agg(n.name, ', ') from public.list_node n
    where n.node_type = 'product' and exists (select 1 from public.list_node o
      where o.shop_category_id = n.shop_category_id and o.node_type = 'product' and o.id <> n.id
        and lower(o.name) = lower(n.name))),
  null, 'no list has the same name twice');
select is((select count(*)::int from public.list_node n where n.node_type = 'product'
    and not exists (select 1 from public.list_item i where i.node_id = n.id)), 0, 'each says how it is sold');
select is_empty($$ select lower(name) from public.list_node where node_type = 'product'
    group by shop_category_id, lower(name) having count(*) > 1 $$, 'no name is in it twice');
select results_eq($$ select i.unit, i.min_qty, i.max_qty, i.step from public.list_item i
    join public.list_node n on n.id = i.node_id where n.name = 'Mutton biryani cut' $$,
  $$ values ('kg', 0.5, 10.0, 0.5) $$, 'with its weights');

-- A list for the tests: Fruit > Mango, Banana, and an empty category "Drinks" -----------------------

create function tests.kg() returns jsonb language sql immutable as
  $$ select '{"unit": "kg", "variant_mode": "weight", "min_qty": 0.5, "max_qty": 5, "step": 0.25}'::jsonb $$;
create function tests.pack(more jsonb default '{}') returns jsonb language sql immutable as
  $$ select '{"unit": "pack", "variant_mode": "none"}'::jsonb || more $$;
create function tests.sizes(sizes text, list text default 'preset') returns jsonb language sql immutable as
  $$ select jsonb_build_object('unit', 'piece', 'variant_mode', 'size', 'size_template_id', tests.id(list), 'sizes', sizes::jsonb) $$;
create function tests.add_item(key text, parent text, details jsonb default tests.pack()) returns text
language sql as $$
  select tests.outcome(format('select public.add_list_item(%L, %L, %L, %L, new_id => %L)',
    tests.id('groceries'), tests.id(parent), key, details, tests.id('list ' || key)));
$$;
create function tests.add_folder(key text, parent text) returns text
language sql as $$
  select tests.outcome(format('select public.add_list_category(%L, %L, %L, new_id => %L)',
    tests.id('groceries'), tests.id(parent), key, tests.id('list ' || key)));
$$;

select tests.login('admin');
select is(tests.add_folder('Fruit', null), 'done', 'a category at the top');
select is(tests.add_folder('Drinks', null), 'done', 'and another one');
select is(tests.add_item('Mango', 'list Fruit', tests.kg()), 'done', 'an item sold by weight');
select is(tests.add_item('Banana', 'list Fruit', tests.pack('{"mrp": 4500, "barcode": "89012345", "brand": " Farm "}')),
  'done', 'an item with an MRP, a barcode and a brand');
select is(tests.add_item('Banana', 'list Fruit'), 'done', 'the same tap sent twice');
select tests.logout();
select results_eq($$ select name, sort_order, depth::int, published_at from public.list_node where parent_id = tests.id('list Fruit') order by sort_order $$,
  $$ values ('Mango', 1, 2, null::timestamptz), ('Banana', 2, 2, null) $$, 'adds one item, at the bottom, as a draft');
select results_eq($$ select brand, unit, mrp, barcode from public.list_item where node_id = tests.id('list Banana') $$,
  $$ values ('Farm', 'pack', 4500, '89012345') $$, 'and keeps what the first tap sent');

-- Who may read and change them ----------------------------------------------------------------------

select is(tests.who_can($$ select 1 from public.list_node $$), 'admin', 'only the Super Admin reads the lists');
select is(tests.who_can($$ select 1 from public.list_item $$), 'admin', 'and how the items are sold');
select is(tests.who_can($$ select public.add_list_category(tests.id('groceries'), null, 'New') $$), 'admin', 'only the Super Admin adds a category');
select is(tests.who_can($$ select public.add_list_item(tests.id('groceries'), null, 'New', tests.pack()) $$), 'admin', 'adds an item');
select is(tests.who_can($$ select public.edit_list_node(tests.id('list Mango'), 'New') $$), 'admin', 'renames');
select is(tests.who_can($$ select public.publish_list(tests.id('list Mango'), true) $$), 'admin', 'publishes');
select is(tests.who_can($$ select * from public.list_move_targets(tests.id('list Mango')) $$), 'admin', 'sees where something can go');
select is(tests.who_can($$ select public.move_list_node(tests.id('list Mango'), null) $$), 'admin', 'moves');
select is(tests.who_can($$ select public.reorder_list_level(tests.id('groceries'), null, '{}') $$), 'admin', 'reorders');
select is(tests.who_can($$ select public.delete_list_node(tests.id('list Mango')) $$), 'admin', 'removes');
select is(tests.who_can($$ select * from public.list_categories(tests.id('groceries')) $$), 'admin', 'sees the categories');
select is(tests.who_can($$ select * from public.list_sizes() $$), 'admin', 'and how long each list is');

-- R1, R2, R3 and R4 -----------------------------------------------------------------------------------

select tests.login('admin');
select is(tests.add_item('Seed', 'list Mango'), '422 R1 Products can''t contain items. Mark it as a category first.', 'R1');
select is(tests.add_folder('Citrus', 'list Fruit'),
  '422 R2 This category holds products. Add a new sub-category elsewhere or move the products first.', 'R2 for a category');
select is(tests.add_folder('Cold', 'list Drinks'), 'done', 'a category in an empty category');
select is(tests.add_item('Cola', 'list Drinks'),
  '422 R2 This category holds sub-categories. Add the product inside one of them.', 'R2 for an item');
select is(tests.add_item('Salt', null), 'done', 'R4: an item beside the categories at the top');
select is(concat_ws(', ', tests.add_folder('Level 3', 'list Cold'), tests.add_folder('Level 4', 'list Level 3'),
    tests.add_folder('Level 5', 'list Level 4')), 'done, done, done', 'five levels of categories');
select is(tests.add_folder('Level 6', 'list Level 5'), '422 R3 Maximum depth reached.', 'R3');
select is(tests.add_item('Juice', 'list Level 5'), 'done', 'an item in the fifth');
select tests.logout();
select is(tests.outcome($$ select private.why_not_in_list(null, null, 'product', 0) $$), 'done', 'no parent, no reason against it');

-- What is refused --------------------------------------------------------------------------------------

select tests.login('admin');
select is(tests.add_item('Copy', 'list Fruit', tests.pack('{"barcode": "89012345"}')),
  '422 barcode Banana has this barcode already.', 'the same barcode twice');
select matches(tests.add_item('Bad', 'list Fruit', tests.pack('{"barcode": "123"}')), '^23514', 'a barcode that is too short');
select matches(tests.add_item('Bad', 'list Fruit', tests.kg() || '{"mrp": 100}'), '^23514', 'an MRP on something sold by weight');
select matches(tests.add_item('Bad', 'list Fruit', tests.kg() - 'step'), '^23514', 'a weight without a step');
select is(tests.add_item('Bad', 'list Fruit', tests.sizes('["2kg"]')), '422 sizes Pick the sizes from the list.', 'a size that is not in the list');
select is(tests.add_item('Bad', 'list Fruit', tests.sizes('["Small"]', 'list_a')), '404 This size list no longer exists.', 'the size list of a shop');
select matches(tests.outcome($$ select public.edit_list_node(tests.id('list Mango'), 'Mango', array[tests.id('shop_a') || '/a.jpg']) $$),
  '^23514', 'the photo of a shop');

-- Changing ----------------------------------------------------------------------------------------------

select is(tests.outcome($$ select public.edit_list_node(tests.id('list Mango'), 'Ripe mango', '{ezyo/mango.jpg}', tests.sizes('["1kg", "500g"]')) $$),
  'done', 'another name, photo and way of selling');
select is(tests.outcome($$ select public.edit_list_node(tests.id('list Mango'), 'Mango') $$), 'done', 'only the name');
select results_eq($$ select n.name, n.image_urls, i.sizes, i.min_qty from public.list_node n join public.list_item i on i.node_id = n.id
    where n.id = tests.id('list Mango') $$,
  $$ values ('Mango', '{ezyo/mango.jpg}'::text[], '{500g,1kg}'::text[], null::numeric) $$, 'keeps the rest, with the sizes in the order of their list');
select is(tests.outcome($$ update public.size_template set "values" = '{500g}' where id = tests.id('preset') $$),
  '422 sizes Products still use 1kg, so that has to stay in the list.', 'a size that is used stays in its list');
select is(tests.outcome($$ update public.size_template set "values" = '{250g,500g,1kg}' where id = tests.id('preset') $$),
  'done', 'another size can be added');

-- Publishing ----------------------------------------------------------------------------------------------

select is(public.publish_list(tests.id('list Mango'), true), 1, 'one item is published');
select is(public.publish_list(tests.id('list Fruit'), true), 1, 'then the rest of its category');
select results_eq($$ select name, items, published from public.list_categories(tests.id('groceries')) where parent_id is null order by name $$,
  $$ values ('Drinks', 1, 0), ('Fruit', 2, 2) $$, 'the categories count what is inside, at any depth');
select is(public.publish_list(tests.id('list Fruit'), false), 2, 'and all of it is a draft again');

-- Moving, order and removing (R7, R9) ---------------------------------------------------------------------

select set_eq($$ select array_to_string(path, ' > ') from public.list_move_targets(tests.id('list Mango')) $$,
  $$ values (''), ('Drinks > Cold > Level 3 > Level 4 > Level 5') $$, 'an item goes to the top or beside other items');
select is(tests.outcome($$ select public.move_list_node(tests.id('list Drinks'), tests.id('list Level 4')) $$),
  '422 R9 A category can''t be moved into itself.', 'R9');
select is(tests.outcome($$ select public.move_list_node(tests.id('list Level 3'), null) $$), 'done', 'a category moves with all that is in it');
select is((select depth::int from public.list_node where id = tests.id('list Juice')), 4, 'and its items know their new level');
select public.reorder_list_level(tests.id('groceries'), tests.id('list Fruit'), array[tests.id('list Banana'), tests.id('list Mango')]);
select is((select string_agg(name, ', ' order by sort_order) from public.list_node where parent_id = tests.id('list Fruit')),
  'Banana, Mango', 'a new order');
select is(tests.outcome($$ select public.delete_list_node(tests.id('list Fruit')) $$),
  '422 R7 Move or remove its items first.', 'R7');
select tests.outcome($$ select public.delete_list_node(tests.id('list Banana')) $$);
select is(tests.outcome($$ select public.delete_list_node(tests.id('list Banana')) $$), 'done', 'removing it twice is fine');

-- The log ---------------------------------------------------------------------------------------------------

select ok((select public.read_activity(type => 'products') -> 'names' ? tests.id('list Fruit')::text), 'the log knows the names');

select * from finish();
rollback;
