-- Issue #30: the Super Admin confirms what a shop has paid.
begin;
\ir fixtures.psql
select plan(14);

create function tests.day(days int default 0) returns date language sql as $$
  select (now() at time zone 'Asia/Kolkata')::date + days
$$;
create function tests.confirm(seen date, note text default null) returns date language plpgsql as $$
declare
  answer date;
begin
  perform tests.login('admin');
  answer := public.confirm_payment(tests.id('shop_a'), seen, note);
  perform tests.logout();
  return answer;
end;
$$;
create function tests.after(day date) returns date language sql as $$ select (day + interval '1 month')::date $$;

select is(tests.who_can($$ select public.confirm_payment(tests.id('shop_a'), null) $$),
  'admin', 'only the Super Admin confirms a payment, not the owner');

select is(tests.confirm(null, ' UPI 1234 '), tests.after(tests.day(-1)), 'the first month starts today');
select results_eq(
  $$ select status::text, paid_until, confirmed_by, payment_note from public.subscription where shop_id = tests.id('shop_a') $$,
  $$ values ('active', tests.after(tests.day(-1)), tests.id('admin'), 'UPI 1234') $$, 'who confirmed it is saved, with the note');
select is(tests.confirm(null), tests.after(tests.day(-1)), 'the same tap again');
select is((select payment_note from public.subscription where shop_id = tests.id('shop_a')), 'UPI 1234', 'does not add another month');

update public.subscription set status = 'payment_sent', owner_marked_paid_at = now(), paid_until = tests.day(5)
where shop_id = tests.id('shop_a');
select is(tests.confirm(tests.day(5)), tests.after(tests.day(5)), 'paying early loses no days');
select is((select status::text from public.subscription where shop_id = tests.id('shop_a')), 'active', 'and it no longer waits for Ezyo');
select is((select payment_note from public.subscription where shop_id = tests.id('shop_a')), null, 'an old note does not stay');

update public.subscription set status = 'lapsed', paid_until = tests.day(-3) where shop_id = tests.id('shop_a');
select is(tests.confirm(tests.day(-3)), tests.after(tests.day(-3)), 'in the 3 days after the end, the month follows the last one');
update public.subscription set status = 'lapsed', paid_until = tests.day(-4) where shop_id = tests.id('shop_a');
select is(tests.confirm(tests.day(-4)), tests.after(tests.day(-1)), 'after that the shop was hidden, and it starts today');

update public.subscription set paid_until = '2099-01-31' where shop_id = tests.id('shop_a');
select is(tests.confirm('2099-01-31'), '2099-02-28'::date, 'a short month ends on its last day');

select is((select paid_until from public.subscription where shop_id = tests.id('shop_b')), null, 'other shops do not change');
delete from public.subscription where shop_id = tests.id('shop_a');
select tests.login('admin');
select is(tests.outcome($$ select public.confirm_payment(tests.id('shop_a'), null) $$),
  '404 This shop has no subscription yet.', 'there has to be a subscription');
select tests.logout();
select is(tests.who_can($$ select 1 from public."order" where status = 'new' and shop_id = tests.id('shop_b') $$),
  'admin customer_2 handler_a owner_b', 'the Super Admin sees the waiting orders of every shop');

select * from finish();
rollback;
