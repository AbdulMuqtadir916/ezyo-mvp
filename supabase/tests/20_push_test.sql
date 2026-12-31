-- Issue #24: who gets a push alert, and that a missing one never stops an order.
begin;
\ir fixtures.psql
select plan(19);

insert into public.device (user_id, fcm_token)
  select tests.id(who), 'phone of ' || who
  from unnest('{owner_a,owner_b,handler_a,manager_a,catalogue_a,customer_2,admin}'::text[]) who;
update public.staff_member set receives_order_alerts = true where user_id = tests.id('handler_a');

create function tests.change(new_status text) returns uuid language plpgsql as $$
declare
  event uuid := gen_random_uuid();
begin
  -- As the change of an order writes it, but with an id to look for.
  insert into public.order_event (id, order_id, from_status, to_status)
  values (event, tests.id('order_1'), 'new', new_status::public.order_status);
  return event;
end;
$$;
create function tests.phones(push jsonb, side text) returns text[] language sql as $$
  select array_agg(t order by t) from jsonb_array_elements_text(push -> side) t
$$;

-- Asking the app ---------------------------------------------------------------------------

delete from net.http_request_queue;
delete from vault.secrets where name in ('push_url', 'push_secret');
select lives_ok($$ select tests.change('accepted') $$, 'an order can change before alerts are set up');
select is((select count(*)::int from net.http_request_queue), 0, 'and then nothing is sent');

select vault.create_secret('https://app.example/api/hooks/order-event', 'push_url');
select vault.create_secret('test-secret', 'push_secret');
update public."order" set status = 'accepted' where id = tests.id('order_1');
select is((select count(*)::int from net.http_request_queue), 1, 'one change asks once');
select is((select url from net.http_request_queue), 'https://app.example/api/hooks/order-event', 'the app');
select is((select headers ->> 'authorization' from net.http_request_queue), 'Bearer test-secret', 'with the secret');
select ok(
  exists (select from public.order_event e join net.http_request_queue q
    on (convert_from(q.body, 'utf8')::jsonb ->> 'event_id')::uuid = e.id),
  'and only the id of what happened');

update public."order" set items_total = items_total where id = tests.id('order_1');
select is((select count(*)::int from net.http_request_queue), 1, 'a change that keeps the status asks nothing');

select vault.update_secret((select id from vault.secrets where name = 'push_url'), 'no address');
select lives_ok($$ update public."order" set status = 'preparing' where id = tests.id('order_1') $$,
  'a push that cannot be asked for does not stop the order');
select is((select status::text from public."order" where id = tests.id('order_1')), 'preparing', 'which has changed');

-- Who gets it ------------------------------------------------------------------------------

create temp table push as select tests.change('accepted') as event, null::jsonb as answer;
grant select, update on push to service_role;
set local role service_role;
update push set answer = public.push_for_event(event);
reset role;
select is(tests.phones(answer, 'shop_tokens'), '{phone of handler_a,phone of owner_a}',
  'the owner and the staff with alerts on, and no one else') from push;
select is(tests.phones(answer, 'customer_tokens'), '{test-token-1}', 'on the other side only the customer') from push;
select is(answer - 'shop_tokens' - 'customer_tokens' - 'order_id',
  '{"from_status": "new", "to_status": "accepted", "cancelled_by": null, "by_customer": false, "reason": null, "grand_total": 12000, "shop_name": "Shop A"}',
  'with what the message needs') from push;
select is(public.push_for_event(event), null, 'the same event is not pushed twice') from push;
select is(public.push_for_event(gen_random_uuid()), null, 'and an unknown one not at all');

select is(tests.who_can($$ select public.push_for_event(gen_random_uuid()) $$), '',
  'nobody reads push tokens from the browser');
select is(tests.who_can($$ select 1 from private.pushed_event $$), '', 'or what was sent');
set local role service_role;
select lives_ok($$ delete from public.device where fcm_token = 'phone of admin' $$, 'the server removes a phone that is gone');
reset role;

-- When the Vault cannot be read ------------------------------------------------------------

-- The function now runs as someone who may not open the Vault, so reading it fails.
delete from net.http_request_queue;
grant usage, create on schema private to authenticated;
alter function private.ask_for_push() owner to authenticated;
select lives_ok($$ select tests.change('rejected') $$, 'a Vault that cannot be read does not stop the order');
select is((select count(*)::int from net.http_request_queue), 0, 'it only sends nothing');

select * from finish();
rollback;
