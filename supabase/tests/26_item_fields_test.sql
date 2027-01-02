-- Issue #108, part 1: the details of items that a Super Admin adds.
begin;
\ir fixtures.psql
select plan(47);
grant execute on all functions in schema tests to authenticated, anon;

create function tests.field(name text, type text default 'text', more jsonb default '{}') returns jsonb
language sql as $$ select jsonb_build_object('name', name, 'field_type', type) || more $$;
create function tests.add(name text, type text default 'text', more jsonb default '{}') returns text
language sql as $$
  select tests.outcome(format('select public.add_item_field(%L, %L)', tests.field(name, type, more), tests.id('field ' || name)))
$$;
create function tests.edit(key text, field jsonb) returns text
language sql as $$
  select tests.outcome(format('select public.edit_item_field(%L, %L)', tests.id('field ' || key), field))
$$;
create function tests.kinds(variadic keys text[]) returns jsonb
language sql as $$
  select jsonb_build_object('for_all_shops', false, 'shop_category_ids', array(select tests.id(k) from unnest(keys) k))
$$;
grant execute on all functions in schema tests to authenticated;
insert into public.shop_category (id, name) values (tests.id('cakes'), 'Test cakes'), (tests.id('shoes'), 'Test shoes');

-- GST rate and HSN code ------------------------------------------------------------------------

select results_eq($$ select code, name, field_type::text, choices, for_all_shops, show_to_customers from public.item_field order by sort_order $$,
  $$ values ('gst_rate', 'GST rate', 'choice', '{0%,5%,18%,40%}'::text[], true, false),
            ('hsn_code', 'HSN code', 'text', '{}'::text[], true, false) $$,
  'both are there, for all shops and not for customers');

-- Who may change them ----------------------------------------------------------------------------

select is(tests.who_can($$ select public.add_item_field(tests.field('Anyone')) $$), 'admin', 'only the Super Admin adds a field');
select tests.login('admin');
select is(tests.add('Anyone'), 'done', 'a field with text');
select tests.logout();
select is(tests.who_can($$ select public.edit_item_field(tests.id('field Anyone'), tests.field('Someone')) $$), 'admin', 'changes it');
select is(tests.who_can($$ select public.reorder_item_fields(array[tests.id('field Anyone')]) $$), 'admin', 'puts it in order');
select is(tests.who_can($$ select public.archive_item_field(tests.id('field Anyone'), true) $$), 'admin', 'archives it');
select is(tests.who_can($$ select public.delete_item_field(tests.id('field Anyone')) $$), 'admin', 'and deletes it');
select is_empty(
  $$ select r, t, p from unnest('{anon,authenticated}'::text[]) r, unnest('{item_field,item_field_category}'::text[]) t,
       unnest('{insert,update,delete}'::text[]) p
     where has_table_privilege(r, format('public.%I', t), p) $$,
  'nobody writes to the tables directly');

-- Each type ----------------------------------------------------------------------------------------

select tests.login('admin');
select is(tests.add('Weight of box', 'number'), 'done', 'a number');
select is(tests.add('Vegetarian', 'yes_no'), 'done', 'yes or no');
select is(tests.add('Expiry date', 'date', tests.kinds('cakes')), 'done', 'a date, for one kind of shop');
select is(tests.add('Spice', 'choice', '{"choices": [" Mild ", "Hot"], "help_text": " How hot is it? "}'), 'done', 'a list to pick from');
select results_eq($$ select choices, help_text, sort_order from public.item_field where name = 'Spice' $$,
  $$ values ('{Mild,Hot}'::text[], 'How hot is it?', 7) $$, 'without spaces around, and after the other fields');
select matches(tests.add('Odd', 'colour'), '^22P02', 'no other type');

-- What is refused ----------------------------------------------------------------------------------

select is(tests.add(' '), '422 name Enter a name.', 'no name');
select is(tests.add(repeat('a', 41)), '422 name Use 40 characters or less for the name.', 'a long name');
select is(tests.edit('Spice', tests.field('Spice', 'text')),
  '422 type The type of a field cannot be changed. Add a new field.', 'another type');
select is(tests.add('Empty', 'choice'), '422 choices Keep at least one choice that is offered.', 'a list without choices');
select is(tests.add('Twice', 'choice', '{"choices": ["Red", "red "]}'), '422 choices Two choices are the same.', 'the same choice twice');
select is(tests.add('Blank', 'choice', '{"choices": ["Red", " "]}'), '422 choices A choice cannot be empty.', 'an empty choice');
select is(tests.add('Nowhere', 'text', tests.kinds(variadic '{}')), '422 categories Choose at least one kind of shop.', 'for no shop at all');
select is((select count(*)::int from public.item_field), 7, 'what is refused leaves nothing behind');
select is(tests.edit('Gone', tests.field('Gone')), '404 This field no longer exists.', 'a field that is not there');

-- The same save twice ------------------------------------------------------------------------------

select is(tests.outcome(format('select public.add_item_field(%L, %L)', tests.field('Box weight', 'number'), tests.id('field Weight of box'))),
  'done', 'adding it again, when the first answer got lost');
select is((select name from public.item_field where id = tests.id('field Weight of box')), 'Box weight',
  'saves what the form has now');

-- A choice that is no longer offered -----------------------------------------------------------------

select is(tests.edit('Spice', tests.field('Spice', 'choice', '{"choices": ["Hot", "Mild", "Medium"], "retired_choices": ["Mild", "Gone"]}')),
  'done', 'choices get another order, a new one, and one that is no longer offered');
select results_eq($$ select choices, retired_choices from public.item_field where name = 'Spice' $$,
  $$ values ('{Hot,Mild,Medium}'::text[], '{Mild}'::text[]) $$, 'only a choice of the field is in there');
select is(tests.edit('Spice', tests.field('Spice', 'choice', '{"choices": ["Hot"], "retired_choices": ["Hot"]}')),
  '422 choices Keep at least one choice that is offered.', 'one has to be left');

-- Two fields with one name ---------------------------------------------------------------------------

select is(tests.add('hsn CODE'), '422 name There is a field with this name already.', 'a name that is taken, with other capitals');
select is(tests.outcome(format('select public.add_item_field(%L, %L)', tests.field('Expiry date', 'text', tests.kinds('shoes')), tests.id('field shoes'))),
  'done', 'the same name for another kind of shop');
select is(tests.edit('shoes', tests.field('Expiry date', 'text', tests.kinds('shoes', 'cakes'))),
  '422 name There is a field with this name already.', 'not when they get a kind of shop in common');
select is(tests.edit('shoes', tests.field('Expiry date', 'text')), '422 name There is a field with this name already.', 'nor for all shops');
select is((select count(*)::int from public.item_field_category where field_id = tests.id('field shoes')), 1, 'nothing of that is saved');
select is(tests.outcome($$ select public.archive_item_field(tests.id('field Expiry date'), true) $$), 'done', 'an archived field');
select is(tests.edit('shoes', tests.field('Expiry date', 'text')), 'done', 'gives its name free');
select is(tests.outcome($$ select public.archive_item_field(tests.id('field Expiry date'), false) $$),
  '422 name There is a field with this name already.', 'so it does not come back beside the other one');

-- GST rate and HSN code stay ---------------------------------------------------------------------------

create temp table standard as select id, code from public.item_field where code is not null;
select is(tests.outcome($$ select public.archive_item_field((select id from standard where code = 'gst_rate'), true) $$),
  '422 standard Ezyo needs this field, so it cannot be archived.', 'they cannot be archived');
select is(tests.outcome($$ select public.delete_item_field((select id from standard where code = 'hsn_code')) $$),
  '422 standard Ezyo needs this field, so it cannot be deleted.', 'nor deleted');
select is(tests.outcome($$ select public.edit_item_field((select id from standard where code = 'gst_rate'),
    tests.field('Tax', 'choice', tests.kinds('cakes') || '{"choices": ["0%", "2.5%", "Exempt"]}')) $$),
  '422 choices Write each GST rate as a number and %, such as 18%.', 'a GST rate is a number and %');
select public.edit_item_field((select id from standard where code = 'gst_rate'),
  tests.field('Tax', 'choice', tests.kinds('cakes') || '{"choices": ["0%", "2.5%"]}'));
select results_eq($$ select name, for_all_shops, choices from public.item_field where code = 'gst_rate' $$,
  $$ values ('Tax', true, '{0%,2.5%}'::text[]) $$, 'it can get another name and rates, but stays for all shops');

-- Order, deleting and the log ----------------------------------------------------------------------------

select public.reorder_item_fields(array[tests.id('field Spice'), tests.id('field Vegetarian')]);
select is((select string_agg(name, ', ' order by sort_order) from (select * from public.item_field order by sort_order limit 3) f),
  'Spice, Vegetarian, Tax', 'a new order');
select public.delete_item_field(tests.id('field Vegetarian'));
select is(tests.outcome($$ select public.delete_item_field(tests.id('field Vegetarian')) $$), 'done', 'deleting it twice is fine');
select tests.logout();
select matches(tests.outcome($$ delete from public.shop_category where id = tests.id('cakes') $$), '^23503',
  'a kind of shop that a field names cannot be deleted');
select is((select count(*)::int from public.activity_log where entity = 'item_field_category' and entity_id = tests.id('field Expiry date')), 1,
  'the log says which field got a kind of shop');
select tests.login('admin');
select is((select public.read_activity(type => 'products') -> 'names' ->> tests.id('field Expiry date')::text), 'Expiry date',
  'and knows its name');
select tests.logout();

-- Who may read them --------------------------------------------------------------------------------------

select is(tests.who_can($$ select 1 from public.item_field where code = 'hsn_code' $$),
  'admin catalogue_a manager_a owner_a owner_b', 'the fields are for people who work on a catalogue');
select is(tests.who_can($$ select 1 from public.item_field_category where field_id = tests.id('field Expiry date') $$),
  'admin catalogue_a manager_a owner_a owner_b', 'and so are its kinds of shops');

select * from finish();
rollback;
