-- Issue #13: hidden nodes, and everything below them, never reach someone who is shopping.
-- The people and shops are in fixtures.psql.
begin;
\ir fixtures.psql
select plan(8);

-- Shop A gets a third level, with a hidden category in the middle.
insert into public.catalog_node (id, shop_id, parent_id, node_type, name, depth, sort_order, is_hidden) values
  (tests.id('dry'), tests.id('shop_a'), null, 'category', 'Dry', 1, 3, false),
  (tests.id('nuts'), tests.id('shop_a'), tests.id('dry'), 'category', 'Nuts', 2, 1, false),
  (tests.id('almonds'), tests.id('shop_a'), tests.id('nuts'), 'product', 'Almonds', 3, 1, false),
  (tests.id('dates'), tests.id('shop_a'), tests.id('dry'), 'category', 'Dates', 2, 2, true),
  (tests.id('ajwa'), tests.id('shop_a'), tests.id('dates'), 'product', 'Ajwa', 3, 1, false);

create function tests.names(shop text) returns text
language sql as $$
  select coalesce(string_agg(name, ', ' order by name), 'none') from public.visible_nodes(tests.id(shop))
$$;
grant execute on all functions in schema tests to authenticated;

select tests.login('customer_1');
select is(tests.names('shop_a'), 'Almonds, Apples, Dry, Fruit, Nuts', 'no hidden category, and nothing inside one');
select is(tests.names('shop_b'), 'Bread', 'no hidden product, and only this shop');
select is(tests.names('nowhere'), 'none', 'nothing for a shop that does not exist');
select tests.login('owner_a');
select is(tests.names('shop_a'), 'Almonds, Apples, Dry, Fruit, Nuts', 'the owner sees the same while shopping');
select tests.login('catalogue_a');
select is(tests.names('shop_a'), 'Almonds, Apples, Dry, Fruit, Nuts', 'and so does the staff');
select tests.login('stranger');
select is(tests.names('shop_a'), 'none', 'nothing without a profile');
select tests.logout();

update public.catalog_node set is_hidden = true where id = tests.id('dry');
select tests.login('customer_1');
select is(tests.names('shop_a'), 'Apples, Fruit', 'hiding the top hides every level below it');
select tests.logout();
update public.catalog_node set is_hidden = false where id in (tests.id('dry'), tests.id('dates'));
select tests.login('customer_1');
select is(tests.names('shop_a'), 'Ajwa, Almonds, Apples, Dates, Dry, Fruit, Nuts', 'showing them again brings all of it back');

select * from finish();
rollback;
