-- Issue #26: an owner adds staff, and decides what each of them may do.
begin;
\ir fixtures.psql
select plan(29);

create function tests.add(phone text, name text default null, role_preset text default 'order_handler',
  permissions text default '{"orders.view": true}', alerts boolean default true) returns text
language sql as $$
  select tests.outcome(format('select public.add_staff(%L, %L, %L, %L, %L, %L)',
    tests.id('shop_a'), phone, role_preset, permissions, alerts, name))
$$;
create function tests.name_of(phone text) returns text language sql stable security definer as $$
  select p.name from public.profiles p where p.phone = name_of.phone
$$;
-- The boxes this person has in shop A, whether they are staff or the owner.
create function tests.boxes() returns text language sql stable security definer as $$
  select coalesce(string_agg(p::text, ' ' order by p), 'none')
  from unnest(enum_range(null::public.shop_permission)) p
  where tests.id('shop_a') in (select private.shops_where_i_can(p))
$$;
-- What someone in shop A can really do. An x is a 403, or an order they can't see.
create function tests.tries() returns text language sql as $$
  select concat_ws(' ',
    case when exists (select from public."order" where id = tests.id('order_1')) then 'view' else 'x' end,
    case tests.outcome(format('select public.accept_order(%L)', tests.id('order_1')))
      when 'done' then 'accept' when '403 You do not have permission to do this.' then 'x' else '?' end,
    case tests.outcome(format('select public.set_order_status(%L, ''preparing'')', tests.id('order_1')))
      when 'done' then 'update' when '403 You do not have permission to do this.' then 'x' else '?' end,
    case tests.outcome(format('select public.set_hidden(%L, false)', tests.id('apples')))
      when 'done' then 'products' when '403 You do not have permission to do this.' then 'x' else '?' end,
    case tests.outcome(format('select public.set_stock(%L, true)', tests.id('apples')))
      when 'done' then 'stock' when '403 You do not have permission to do this.' then 'x' else '?' end)
$$;

-- Adding -----------------------------------------------------------------------------

select is(array(
    select p.proname::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'add_staff'
      and (has_function_privilege('anon', p.oid, 'execute') or p.pronargs <> 6)
  ), '{}', 'there is one add_staff, and nobody calls it without a login');
select is(tests.who_can($$ select public.add_staff(tests.id('shop_a'), '+12025550108', 'manager', name => 'Asha') $$),
  'owner_a', 'only the owner adds staff, also not a manager with every box');

select tests.login('owner_a');
select is(tests.add('+12025550130', '  Asha '), 'done', 'someone who never logged in');
select is(tests.name_of('+12025550130'), 'Asha', 'gets the name that the owner typed');
select is(tests.add('+12025550130', 'Asha'), 'done', 'the same again is fine');
select is((select count(*) from public.staff_member s join public.profiles p on p.id = s.user_id where p.phone = '+12025550130'),
  1::bigint, 'and adds nobody twice');
select is(tests.add('+12025550130', 'Asha', 'manager'), '422 staff This person already works in your shop.',
  'with another role it says so');
select is(tests.add('+12025550130', 'Asha', alerts => false), '422 staff This person already works in your shop.',
  'or with other boxes');
select is(tests.add('+12025550107', 'Another name'), 'done', 'a customer can work in a shop too');
select is(tests.name_of('+12025550107'), 'customer_1', 'and keeps their own name');
select is(tests.add('+12025550131', ' '), 'done', 'without a name');
select is(tests.name_of('+12025550131'), null, 'there is none');
select is(tests.add('+12025550101'), '422 staff This is your own number. You can do everything already.',
  'an owner is not their own staff');
select is(tests.add('+12025550102', 'x'), 'done', 'the owner of another shop can help out');
select matches(tests.add('12345'), '^23514 .*"profiles_phone_check"$', 'something that is not a phone number is refused');
select matches(tests.add('+12025550132', permissions => '{"orders.accept": true}'),
  '^23514 .*"staff_member_permissions_check"$', 'accepting needs seeing');
select is(tests.name_of('+12025550132'), null, 'and then nothing of it is saved');

-- What they may do ---------------------------------------------------------------------

select tests.login('owner_a');
select is(tests.boxes(), 'orders.view orders.accept orders.update catalogue.edit stock.edit',
  'the owner has every box, without being staff');
select is(tests.tries(), 'view accept update products stock', 'and can do everything');

-- Each box alone. The owner changes them directly, like the app does.
create temp table seen (box text, result text);
grant all on seen to authenticated;
do $$
declare
  box text;
begin
  foreach box in array '{orders.view,orders.accept,orders.update,catalogue.edit,stock.edit,none}'::text[] loop
    perform tests.logout();
    update public."order" set status = 'new' where id = tests.id('order_1');
    perform tests.login('owner_a');
    update public.staff_member
    set permissions = case when box = 'none' then '{}'
      when box like 'orders.%' then jsonb_build_object('orders.view', true, box, true)
      else jsonb_build_object(box, true) end
    where id = tests.id('manager_a');
    -- Someone else accepts it, so that it can move on.
    if box = 'orders.update' then
      perform public.accept_order(tests.id('order_1'));
    end if;
    perform tests.login('manager_a');
    insert into seen values (box, tests.tries());
  end loop;
end $$;
select is((select result from seen where box = 'orders.view'), 'view x x x x', 'only "see orders"');
select is((select result from seen where box = 'orders.accept'), 'view accept x x x', 'only "accept and reject"');
select is((select result from seen where box = 'orders.update'), 'view x update x x', 'only "move on"');
select is((select result from seen where box = 'catalogue.edit'), 'x x x products x', 'only "products"');
select is((select result from seen where box = 'stock.edit'), 'x x x x stock', 'only "stock"');
select is((select result from seen where box = 'none'), 'x x x x x', 'nothing');

select tests.login('owner_a');
delete from public.staff_member where id = tests.id('handler_a');
select tests.login('handler_a');
select is(tests.boxes(), 'none', 'someone who was removed has no box');
select is(tests.tries(), 'x x x x x', 'and can do nothing any more');

select tests.logout();
select results_eq(
  $$ select action::text, count(*) from public.activity_log
     where entity = 'staff_member' and shop_id = tests.id('shop_a') and actor_id = tests.id('owner_a')
     group by action order by action::text $$,
  $$ values ('delete', 1::bigint), ('insert', 4), ('update', 6) $$, 'the log has every change, with the owner');
select is((select count(*) from public.staff_member where shop_id = tests.id('shop_a')), 7::bigint,
  'four were added and one was removed');

select * from finish();
rollback;
