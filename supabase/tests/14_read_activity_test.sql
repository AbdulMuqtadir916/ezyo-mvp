-- Issue #27: who reads the activity log, and what an entry says.
begin;
\ir fixtures.psql
select plan(32);

-- A test is one transaction, so everything has the same time. This makes what happened since
-- the last call one save, a number of minutes ago.
create function tests.was_saved(minutes_ago int) returns void language sql security definer as $$
  update public.activity_log set created_at = now() - make_interval(mins => minutes_ago)
  where created_at = now()
$$;
create function tests.log(shop text default 'shop_a', actor text default null, type text default null,
  older_than timestamptz default null) returns jsonb
language sql as $$
  select public.read_activity(tests.id(shop), tests.id(actor), type, older_than)
$$;
-- "who type minutes-ago" of each entry
create function tests.lines(log jsonb) returns text[] language sql as $$
  select coalesce(array_agg(concat_ws(' ', coalesce(e ->> 'who', '-'), e ->> 'type',
    round(extract(epoch from now() - (e ->> 'at')::timestamptz) / 60)) order by place), '{}')
  from jsonb_array_elements(log -> 'entries') with ordinality x(e, place)
$$;
delete from public.activity_log;

-- Who ----------------------------------------------------------------------------------

select is(tests.who_can($$ select public.read_activity(tests.id('shop_a')) $$), 'admin owner_a',
  'the owner reads the log of their shop, and the Super Admin does');
select is(tests.who_can($$ select public.read_activity() $$), 'admin', 'only the Super Admin reads all shops');
select is(tests.who_can($$ select count(*) from public.activity_people(tests.id('shop_a')) $$), 'admin owner_a',
  'the same goes for the people in it');
select is(tests.who_can($$ select count(*) from public.activity_people() $$), 'admin', 'in one shop or in all');
select tests.login('manager_a');
select is(tests.outcome($$ select public.read_activity(tests.id('shop_a')) $$),
  '403 You do not have permission to do this.', 'staff get a 403, also with every box ticked');
select is(tests.outcome($$ select public.activity_people(tests.id('shop_a')) $$),
  '403 You do not have permission to do this.', 'for the people too');
select tests.login('owner_a');
select is(tests.outcome($$ select public.read_activity(type => 'orders') $$),
  '403 You do not have permission to do this.', 'an owner has to say which shop');
select tests.logout();
select ok(not has_function_privilege('anon', 'public.read_activity(uuid, uuid, text, timestamptz)', 'execute')
  and not has_function_privilege('anon', 'public.activity_people(uuid)', 'execute'), 'nobody without a login');

-- What -----------------------------------------------------------------------------------

select tests.login('manager_a');
select public.set_stock(tests.id('apples'), false);
select tests.was_saved(50);
select public.accept_order(tests.id('order_1'), jsonb_build_object(tests.id('item_1'), 1.05));
select tests.was_saved(40);
select tests.login('owner_a');
delete from public.staff_member where id = tests.id('catalogue_a');
select tests.was_saved(30);
select tests.login('admin');
update public.subscription set payment_note = 'Cash' where shop_id = tests.id('shop_a');
select tests.was_saved(20);
update public.shop set delivery_fee = 100 where id = tests.id('shop_b');
update public.app_setting set value = '20' where key = 'order_accept_timeout_min';
select tests.was_saved(10);

select tests.login('owner_a');
create temp table seen as select tests.log() as log;
grant all on seen to authenticated;
select is(tests.lines((select log from seen)),
  '{Ezyo subscription 20,owner_a staff 30,manager_a orders 40,manager_a products 50}',
  'the newest first, each with who and when, and nothing of another shop or of Ezyo');
select is(
  (select jsonb_path_query_array(log, '$.entries[3].changes[*].after.in_stock') from seen), '[false, false]',
  'an entry has every row of the save');
select is(
  (select jsonb_path_query_array(log, '$.entries[3].changes[*].before.in_stock') from seen), '[true, true]',
  'with the values before');
select is((select log #>> array['names', tests.id('apples')::text] from seen), 'Apples', 'and the name of the product');
select is((select log #>> array['names', tests.id('catalogue_a')::text] from seen), 'catalogue_a',
  'someone who was removed from the shop still has a name');
select is((select log #>> '{entries,2,order_id}' from seen), tests.id('order_1')::text, 'an order entry says which order');
select is((select log ->> 'next' from seen), null, 'there is nothing older');

select is(tests.lines(tests.log(actor => 'manager_a')), '{manager_a orders 40,manager_a products 50}', 'by person');
select is(tests.lines(tests.log(type => 'staff')), '{owner_a staff 30}', 'by type');
select is(tests.lines(tests.log(actor => 'owner_a', type => 'orders')), '{}', 'by both');
select results_eq($$ select name from public.activity_people(tests.id('shop_a')) $$, '{Ezyo,manager_a,owner_a}'::text[],
  'the people who changed something');
select tests.login('admin');
select is(tests.lines(public.read_activity()),
  '{admin shop 10,admin shop 10,admin subscription 20,owner_a staff 30,manager_a orders 40,manager_a products 50}',
  'the Super Admin sees every shop, the settings of Ezyo, and their own name');

-- Names that an owner can't read ----------------------------------------------------------

select tests.login('manager_a');
select public.delete_node(tests.id('plums'));
select tests.was_saved(5);
select tests.logout();
update public.profiles set name = null where id in (tests.id('manager_a'), tests.id('no_boxes_a'));
update public.staff_member set permissions = '{"stock.edit": true}' where id = tests.id('no_boxes_a');
select tests.login('no_boxes_a');
select public.set_stock(tests.id('apples'), true);
select tests.was_saved(4);
select tests.logout();
delete from public.staff_member where id = tests.id('no_boxes_a');
delete from public.activity_log where created_at = now();
select tests.login('owner_a');
select is(tests.lines(tests.log(type => 'products')), '{Someone products 4,+12025550105 products 5,+12025550105 products 50}',
  'without a name it is the phone number, but not of someone who left');
select is(tests.log(type => 'products') #>> array['names', tests.id('plums')::text], 'Plums', 'a deleted product has its last name');

-- The app chooses the id of a new product. It can be the id of a person, or of something that
-- another shop has deleted.
select tests.login('owner_b');
select public.delete_node(tests.id('cake'));
select tests.login('owner_a');
select public.delete_node((public.add_product(shop_id => tests.id('shop_a'), parent_id => null,
  name => 'Mine ' || other, unit => 'piece', selling_price => 100, new_id => tests.id(other))).id)
from unnest('{owner_b,cake}'::text[]) other;
select tests.was_saved(3);
select is(tests.log(type => 'products') #>> array['names', tests.id('owner_b')::text], 'Mine owner_b',
  'a product with the id of a person does not tell who that is');
select is(tests.log(type => 'products') #>> array['names', tests.id('cake')::text], 'Mine cake',
  'nor what another shop has deleted');

-- The job that cancels late orders ----------------------------------------------------------

select tests.logout();
delete from public.activity_log;
update public."order" set status = 'new', accept_deadline = now() - interval '1 minute';
insert into public."order" (id, idempotency_key, shop_id, customer_id, items_total, delivery_fee, grand_total,
    payment_method, delivery_address_snapshot, accept_deadline)
  values (tests.id('order_4'), tests.id('order_4'), tests.id('shop_a'), tests.id('customer_1'), 100, 0, 100, 'cash', '{}', now());
delete from public.activity_log;
select private.cancel_expired_orders();
select tests.was_saved(3);
select tests.login('owner_a');
select is(tests.lines(tests.log()), '{- orders 3,- orders 3}', 'orders that ran out of time together are an entry each, by nobody');
select is((select count(distinct e ->> 'order_id') from jsonb_array_elements(tests.log() -> 'entries') e), 2::bigint, 'one per order');
select is_empty($$ select * from public.activity_people(tests.id('shop_a')) $$, 'nobody is not in the list of people');

-- The customer ---------------------------------------------------------------------------------

select tests.act_as('customer_1');
delete from public.activity_log;
update public."order" set status = 'cancelled', cancelled_by = 'customer' where id = tests.id('order_1');
select tests.was_saved(2);
select tests.login('owner_a');
select is(tests.lines(tests.log()), '{customer_1 orders 2}', 'what a customer did to their order is in the log');
select is_empty($$ select * from public.activity_people(tests.id('shop_a')) $$, 'but customers are not in the list of people');

-- Pages ------------------------------------------------------------------------------------------

select tests.logout();
delete from public.activity_log;
insert into public.activity_log (shop_id, actor_id, entity, entity_id, action, before, after, created_at)
  select tests.id('shop_a'), tests.id('owner_a'), 'catalog_node', tests.id('apples'), 'update', '{}', '{}', now() - make_interval(mins => m)
  from generate_series(1, 60) m, generate_series(1, 2);
select tests.login('owner_a');
create temp table pages as
  with first as (select tests.log() as log)
  select log, tests.log(older_than => (log ->> 'next')::timestamptz) as second from first;
grant all on pages to authenticated;
select is((select tests.lines(log) || tests.lines(second) from pages),
  array(select 'owner_a products ' || m from generate_series(1, 60) m),
  'thirty saves at a time, none twice and none left out');
select ok((select log ->> 'next' is not null and second ->> 'next' is null from pages), 'and it says when there is no more');
select is(tests.lines(tests.log(older_than => now() - interval '60 minutes')), '{}', 'after the last one there is nothing');

select * from finish();
rollback;
