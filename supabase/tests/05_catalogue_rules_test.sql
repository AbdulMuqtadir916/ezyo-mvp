-- Issue #10: rules R1 to R9, tried as a manager of shop A through the functions the app calls.
begin;
\ir fixtures.psql
select plan(59);

-- "done", or the status code, the rule and the message the seller would see.
create function tests.outcome(statement text) returns text
language plpgsql as $$
declare
  code text;
  rule text;
  message text;
begin
  execute statement;
  return 'done';
exception when others then
  get stacked diagnostics code = returned_sqlstate, rule = pg_exception_detail, message = message_text;
  return concat_ws(' ',
    case code when 'PT422' then '422' when 'PT404' then '404' when '42501' then '403' else code end,
    nullif(rule, ''), message);
end $$;

-- Items in shop A by name. Names are unique in this file.
create function tests.item(item_name text) returns public.catalog_node
language sql stable security definer as $$
  select n from public.catalog_node n where n.name = item_name and n.shop_id = tests.id('shop_a')
$$;
create function tests.category(item_name text, inside text default null) returns text
language sql as $$
  select tests.outcome(format('select public.add_category(%L, %L, %L)',
    tests.id('shop_a'), (tests.item(inside)).id, item_name))
$$;
create function tests.product(item_name text, inside text default null) returns text
language sql as $$
  select tests.outcome(format('select public.add_product(%L, %L, %L, ''piece'', 1000)',
    tests.id('shop_a'), (tests.item(inside)).id, item_name))
$$;
create function tests.move(item_name text, inside text) returns text
language sql as $$
  select tests.outcome(format('select public.move_node(%L, %L)', (tests.item(item_name)).id, (tests.item(inside)).id))
$$;
create function tests.targets(item_name text) returns text
language sql as $$
  select string_agg(coalesce(nullif(array_to_string(path, ' > '), ''), '(top)'), ', ' order by position)
  from public.move_targets((tests.item(item_name)).id) with ordinality as t (id, path, position)
$$;

-- Tries every item against every category, and returns where the list of move targets
-- and the move itself do not agree.
create function tests.disagreements() returns table (item text, target text, listed boolean, moved text)
language plpgsql as $$
begin
  for item, target in
    select i.name, c.name from public.catalog_node i cross join public.catalog_node c
    where i.shop_id = tests.id('shop_a') and c.shop_id = i.shop_id and c.id is distinct from i.parent_id
  loop
    listed := exists (select 1 from public.move_targets((tests.item(item)).id) t where t.id = (tests.item(target)).id);
    begin
      moved := tests.move(item, target);
      raise sqlstate 'UNDO0';
    exception when sqlstate 'UNDO0' then null;
    end;
    if listed <> (moved = 'done') then
      return next;
    end if;
  end loop;
end $$;

select tests.login('manager_a');

-- Adding: R1 to R4 ---------------------------------------------------------------

select is(tests.category('Dairy'), 'done', 'a category is added at the top level');
select is(tests.product('Eggs'), 'done', 'R4: a product is added at the top level, next to categories');
select results_eq(
  $$ select name, depth::int, sort_order from public.catalog_node where shop_id = tests.id('shop_a') and parent_id is null order by sort_order $$,
  $$ values ('Fruit', 1, 1), ('Secret', 1, 2), ('Dairy', 1, 3), ('Eggs', 1, 4) $$, 'new items go to the bottom of their level');
select is(tests.product('Yolk', 'Eggs'), '422 R1 Products can''t contain items. Mark it as a category first.', 'R1: nothing goes inside a product');
select is(tests.product('Milk', 'Dairy'), 'done', 'the first item in a category decides what it holds');
select is(tests.product('Curd', 'Dairy'), 'done', 'more of the same kind is fine');
select is(tests.category('Cheese', 'Dairy'),
  '422 R2 This category holds products. Add a new sub-category elsewhere or move the products first.', 'R2: no category among products');
select is(tests.category('Level 1'), 'done', 'level 1');
select is(tests.category('Level 2', 'Level 1'), 'done', 'level 2');
select is(tests.product('Stray', 'Level 1'),
  '422 R2 This category holds sub-categories. Add the product inside one of them.', 'R2: no product among categories');
select is(tests.category('Level 3', 'Level 2'), 'done', 'level 3');
select is(tests.category('Level 4', 'Level 3'), 'done', 'level 4');
select is(tests.category('Level 5', 'Level 4'), 'done', 'level 5');
select is(tests.category('Level 6', 'Level 5'), '422 R3 Maximum depth reached.', 'R3: a sixth level of categories is refused');
select is(tests.product('Deep product', 'Level 5'), 'done', 'R3: a level-5 category can hold products');
select results_eq(
  $$ select n.depth::int, d.unit, d.selling_price, d.mrp, d.in_stock, d.variant_mode::text
     from public.catalog_node n join public.product_details d on d.node_id = n.id where n.name = 'Deep product' $$,
  $$ values (6, 'piece', 1000, null::int, true, 'none') $$, 'a product is saved with its price');

select is(tests.outcome($$ select public.add_category(tests.id('shop_a'), null, 'Twice', new_id => tests.id('twice')) $$), 'done', 'first tap');
select is(tests.outcome($$ select public.add_category(tests.id('shop_a'), null, 'Twice', new_id => tests.id('twice')) $$), 'done', 'second tap');
select is((select count(*) from public.catalog_node where name = 'Twice'), 1::bigint, 'a double tap adds one item');
select alike(tests.outcome($$ select public.add_product(tests.id('shop_a'), null, 'Twice', 'piece', 100, new_id => tests.id('twice')) $$),
  '23505 %', 'an id already used by a category cannot be reused for a product');
select is(tests.outcome($$ select public.add_category(tests.id('shop_a'), tests.id('bread'), 'Lost') $$),
  '404 This item no longer exists.', 'an item of another shop cannot be the parent');
select is(tests.outcome($$ select public.add_category(tests.id('shop_b'), null, 'Lost') $$),
  '403 You do not have permission to do this.', 'nothing is added to another shop');

-- Converting: R5, R6, and R2 and R3 for the place it is in ---------------------------

select is(tests.outcome($$ select public.convert_to_category(tests.id('apples')) $$),
  '422 R5 This product has open orders.', 'R5: a product with an open order stays a product');
select tests.logout();
update public."order" set status = 'delivered', payment_method_recorded = 'cash' where id = tests.id('order_1');
update public.catalog_node set image_urls = '{one.jpg,two.jpg}' where id = tests.id('apples');
select tests.login('manager_a');
select is(tests.outcome($$ select public.convert_to_category(tests.id('apples')) $$), 'done', 'R5: after delivery it can become a category');
select results_eq(
  $$ select n.node_type::text, n.image_urls, (select count(*) from public.product_details d where d.node_id = n.id)
       + (select count(*) from public.weight_config w where w.product_node_id = n.id)
     from public.catalog_node n where n.id = tests.id('apples') $$,
  $$ values ('category', '{one.jpg}'::text[], 0::bigint) $$, 'its prices are dropped and it keeps one photo');
select is(tests.outcome($$ select public.convert_to_category((tests.item('Milk')).id) $$),
  '422 R2 This category holds products. Add a new sub-category elsewhere or move the products first.',
  'R2: a product with products beside it cannot become a category');
select is(tests.outcome($$ select public.convert_to_category((tests.item('Deep product')).id) $$),
  '422 R3 Maximum depth reached.', 'R3: nor can one inside a level-5 category');
select is(tests.outcome($$ select public.convert_to_product((tests.item('Dairy')).id, 'pack', 500) $$),
  '422 R6 Empty this category first.', 'R6: a category with items stays a category');
select is(tests.outcome($$ select public.convert_to_product((tests.item('Twice')).id, 'pack', 500, brand => ' Amul ') $$), 'done',
  'R6: an empty category can become a product');
select results_eq(
  $$ select n.node_type::text, d.unit, d.selling_price, d.brand from public.catalog_node n join public.product_details d on d.node_id = n.id where n.name = 'Twice' $$,
  $$ values ('product', 'pack', 500, 'Amul') $$, 'with the price that was given');
select is(tests.category('Empty A', 'Level 1'), 'done', 'an empty category beside Level 2');
select is(tests.outcome($$ select public.convert_to_product((tests.item('Empty A')).id, 'pack', 500) $$),
  '422 R2 This category holds sub-categories. Add the product inside one of them.',
  'R2: a category with categories beside it cannot become a product');

-- Moving: R9 ----------------------------------------------------------------------
-- Now: Fruit > Apples (a category), Secret > Plums, Dairy > Milk + Curd, Eggs, Twice,
--      Level 1 > (Level 2 > Level 3 > Level 4 > Level 5 > Deep product) + Empty A

select is(tests.targets('Milk'), '(top), Fruit > Apples, Secret, Level 1 > Level 2 > Level 3 > Level 4 > Level 5, Level 1 > Empty A',
  'R9: a product can go to empty categories and ones that hold products, not to where it already is');
select is(tests.category('Two high'), 'done', 'a category');
select is(tests.category('Two high child', 'Two high'), 'done', 'with one inside, so it takes two levels');
select is(tests.targets('Two high'), 'Fruit, Fruit > Apples, Level 1, Level 1 > Level 2, Level 1 > Level 2 > Level 3, Level 1 > Empty A',
  'R9: a category can go where categories fit, counting the levels it brings along');

select is_empty($$ select * from tests.disagreements() $$, 'R9: the list offers exactly the moves the server accepts');

select is(tests.move('Two high', 'Two high child'), '422 R9 A category can''t be moved into itself.', 'a category cannot go inside itself');
select is(tests.move('Two high', 'Level 4'), '422 R3 Maximum depth reached.', 'R3 counts the levels below the moved category');
select is(tests.outcome($$ select public.move_node((tests.item('Milk')).id, tests.id('bread')) $$),
  '404 This item no longer exists.', 'an item cannot move to another shop');
select is(tests.move('Two high', 'Level 2'), 'done', 'a valid move');
select results_eq(
  $$ select name, depth::int from public.catalog_node where name in ('Two high', 'Two high child', 'Level 3') order by depth, sort_order, name $$,
  $$ values ('Level 3', 3), ('Two high', 3), ('Two high child', 4) $$, 'puts it at the bottom and corrects the depth of everything in it');
select tests.logout();
select is((select count(*) from public.activity_log where action = 'update' and entity_id in ((tests.item('Two high')).id, (tests.item('Two high child')).id)),
  1::bigint, 'one move is one line in the log');
select tests.login('manager_a');
select is(tests.outcome($$ select public.move_node((tests.item('Two high')).id, null) $$), 'done', 'and it can go back to the top level');

-- Hiding: R8 -----------------------------------------------------------------------

select is(tests.outcome($$ select public.set_hidden((tests.item('Level 1')).id, true) $$), 'done', 'hide a category');
select is((tests.item('Deep product')).is_hidden, false, 'R8: the items inside keep their own setting');
select is((select public.is_visible(tests.item('Deep product'))), false, 'R8: but count as hidden, also for staff who shop');
select is(tests.who_can($$ select 1 from public.catalog_node where name = 'Deep product' $$),
  'admin catalogue_a manager_a owner_a', 'R8: and customers no longer receive them');
select tests.login('manager_a');
select is(tests.outcome($$ select public.set_hidden((tests.item('Level 1')).id, false) $$), 'done', 'unhide it');
select is(tests.who_can($$ select 1 from public.catalog_node n where n.name = 'Deep product' and n.is_visible $$),
  'admin catalogue_a customer_1 customer_2 handler_a manager_a no_boxes_a owner_a owner_b', 'R8: everything is back');

-- Deleting: R7 ----------------------------------------------------------------------

select tests.login('manager_a');
select is(tests.outcome($$ select public.delete_node((tests.item('Dairy')).id) $$),
  '422 R7 Move or delete its items, or hide the category.', 'R7: a category with items cannot be deleted');
select tests.login('owner_b');
select is(tests.outcome($$ select public.delete_node(tests.id('bread')) $$),
  '422 R5 This product has open orders.', 'a product with an open order cannot be deleted');
select tests.logout();
update public.order_item set removed_by_seller = true where node_id = tests.id('bread');
select tests.login('owner_b');
select is(tests.outcome($$ select public.delete_node(tests.id('bread')) $$), 'done', 'unless the seller took it out of those orders');
select is(tests.outcome($$ select public.delete_node(tests.id('bread')) $$), 'done', 'deleting twice is not an error');
select tests.login('manager_a');
select is(tests.outcome($$ select public.delete_node((tests.item('Empty A')).id) $$), 'done', 'an empty category can be deleted');
select tests.outcome($$ select public.delete_node((tests.item('Milk')).id), public.delete_node((tests.item('Curd')).id) $$);
select is(tests.category('Cheese', 'Dairy'), 'done', 'R2: an emptied category can start again with the other kind');

-- What counts as an open order ----------------------------------------------------------

select tests.logout();
create function tests.open_while() returns table (status public.order_status, is_open boolean)
language plpgsql as $$
begin
  foreach status in array enum_range(null::public.order_status) loop
    update public."order" o set status = open_while.status, payment_method_recorded = 'cash',
      reject_reason = 'Closed', cancelled_by = 'staff', cancel_reason = 'Closed',
      confirm_deadline = now()
    where o.id = tests.id('order_1');
    is_open := private.has_open_orders(tests.id('plums'));
    return next;
  end loop;
end $$;
update public.order_item set node_id = tests.id('plums') where id = tests.id('item_1');
select results_eq($$ select status::text from tests.open_while() where is_open $$,
  $$ values ('new'), ('awaiting_customer'), ('accepted'), ('preparing'), ('out_for_delivery') $$,
  'an order is open until it is delivered, rejected or cancelled');

-- Who may do this ---------------------------------------------------------------------

-- Every change waits its turn here. By then the owner may have taken the permission away.
select tests.act_as('handler_a');
select is(tests.outcome($$ select private.lock_catalogue(tests.id('shop_a')) $$),
  '403 You do not have permission to do this.', 'the permission is checked again after waiting for another change');
select tests.logout();

create temp table calls as select unnest(array[
  $$ select public.add_category(tests.id('shop_a'), null, 'New') $$,
  $$ select public.add_product(tests.id('shop_a'), null, 'New', 'piece', 100) $$,
  $$ select public.convert_to_category(tests.id('plums')) $$,
  $$ select public.convert_to_product(tests.id('apples'), 'piece', 100) $$,
  $$ select public.set_hidden(tests.id('fruit'), true) $$,
  $$ select 1 from public.move_targets(tests.id('plums')) $$,
  $$ select public.move_node(tests.id('plums'), null) $$,
  $$ select public.delete_node(tests.id('plums')) $$
]) as call;
select is_empty($$ select call, tests.who_can(call) from calls where tests.who_can(call) <> 'catalogue_a manager_a owner_a' $$,
  'only the owner and staff with catalogue.edit can call any of these');

select * from finish();
rollback;
