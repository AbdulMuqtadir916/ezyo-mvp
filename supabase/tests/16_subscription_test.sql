-- Issue #32: the owner says that the subscription is paid, and when customers stop seeing a shop.
begin;
\ir fixtures.psql
select plan(19);

-- A day in India, counted from today
create function tests.day(days int default 0) returns date language sql as $$
  select (now() at time zone 'Asia/Kolkata')::date + days
$$;
create function tests.status(shop text) returns text language sql security definer as $$
  select status::text from public.subscription where shop_id = tests.id(shop)
$$;

-- Both shops deliver to this address and have something to buy.
update public.shop set delivery_radius_km = 5;
create function tests.shops_seen() returns text language plpgsql as $$
declare
  seen text;
begin
  perform tests.login('customer_1');
  select coalesce(string_agg(name, ', ' order by name), 'none') into seen
  from public.nearby_shops(17.4, 78.4) where name in ('Shop A', 'Shop B');
  perform tests.logout();
  return seen;
end;
$$;
update public.subscription set status = 'active', paid_until = tests.day(), monthly_amount = 49900;

-- Paid, notify Ezyo ---------------------------------------------------------------------

select is(tests.who_can($$ select public.mark_subscription_paid(tests.id('shop_a')) $$), 'admin owner_a',
  'the owner can say that it is paid, and the Super Admin can for them');
select tests.login('manager_a');
select is(tests.outcome($$ select public.mark_subscription_paid(tests.id('shop_a')) $$),
  '403 You do not have permission to do this.', 'staff get a 403, also with every box ticked');
select tests.logout();
select ok(not has_function_privilege('anon', 'public.mark_subscription_paid(uuid)', 'execute'), 'nobody without a login');

create temp table was as select * from public.subscription;
delete from public.activity_log;
select tests.login('owner_a');
select is(tests.outcome($$ select public.mark_subscription_paid(tests.id('shop_a')) $$), 'done', 'the owner taps it');
select tests.logout();
select is(tests.status('shop_a'), 'payment_sent', 'Ezyo has to look for the money now');
select results_eq(
  $$ select shop_id, paid_until, monthly_amount, confirmed_by, payment_note from public.subscription order by shop_id $$,
  $$ select shop_id, paid_until, monthly_amount, confirmed_by, payment_note from was order by shop_id $$,
  'nothing is paid or confirmed by that');
select is(tests.status('shop_b'), 'active', 'and another shop does not change');
select is((select owner_marked_paid_at from public.subscription where shop_id = tests.id('shop_a')), now(), 'the time is saved');

update public.subscription set owner_marked_paid_at = now() - interval '1 hour' where shop_id = tests.id('shop_a');
delete from public.activity_log;
select tests.login('owner_a');
select is(tests.outcome($$ select public.mark_subscription_paid(tests.id('shop_a')) $$), 'done', 'the same tap again');
select tests.logout();
select is((select owner_marked_paid_at from public.subscription where shop_id = tests.id('shop_a')),
  now() - interval '1 hour', 'keeps the first time');
select is_empty($$ select 1 from public.activity_log $$, 'and is not in the log');

delete from public.subscription where shop_id = tests.id('shop_b');
select tests.login('owner_b');
select is(tests.outcome($$ select public.mark_subscription_paid(tests.id('shop_b')) $$),
  '404 Your shop has no subscription yet. Ask Ezyo to start it.', 'there has to be one');
select tests.logout();

-- The end -----------------------------------------------------------------------------------

insert into public.subscription (shop_id, status, paid_until, monthly_amount)
values (tests.id('shop_b'), 'active', tests.day(-1), 49900);
update public.subscription set status = 'active', paid_until = tests.day() where shop_id = tests.id('shop_a');
delete from public.activity_log;
select private.end_subscriptions();
select is(tests.status('shop_a') || ', ' || tests.status('shop_b'), 'active, lapsed',
  'it ends after the last paid day, not on it');
select results_eq(
  $$ select shop_id, actor_id, after ->> 'status' from public.activity_log $$,
  $$ values (tests.id('shop_b'), null::uuid, 'lapsed') $$, 'the log says that nobody did it');

update public.subscription set status = 'payment_sent', owner_marked_paid_at = now(), paid_until = tests.day(-3);
select private.end_subscriptions();
select is(tests.status('shop_b'), 'payment_sent', 'a payment that Ezyo has not looked at yet goes on waiting');

-- Done when: a lapsed shop disappears from customers after 3 days
update public.subscription set status = 'active' where shop_id = tests.id('shop_a');
select private.end_subscriptions();
select is(tests.shops_seen(), 'Shop A, Shop B', 'three days after the end customers still see a shop, whatever the status');

update public.subscription set paid_until = tests.day(-4);
select is(tests.shops_seen(), 'none', 'a day later they do not, also when the owner has said that it is paid');

select tests.login('admin');
update public.subscription set status = 'active', paid_until = paid_until + interval '1 month'
where shop_id = tests.id('shop_b');
select tests.logout();
select is(tests.shops_seen(), 'Shop B', 'and see it again when Ezyo has confirmed the payment');

select results_eq(
  $$ select schedule, command, active from cron.job where jobname = 'end-subscriptions' $$,
  $$ values ('35 18 * * *', 'select private.end_subscriptions()', true) $$,
  'the job runs every day, five minutes after midnight in India');

select * from finish();
rollback;
