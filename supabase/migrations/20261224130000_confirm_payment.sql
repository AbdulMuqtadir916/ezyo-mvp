-- Issue #30: the Super Admin has seen the money of a shop, and adds a month (ADR-013).
--
-- seen_paid_until is the date on the screen. When it is another one by now, the payment was
-- confirmed already, by a double tap or by someone else, and nothing is added again.
--
-- The month follows the days that are paid. For a shop that customers no longer see, and for
-- a new one, it starts today: nobody pays for days on which the shop was hidden.
create function public.confirm_payment(shop_id uuid, seen_paid_until date, note text default null)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  sub public.subscription;
begin
  if not private.is_super_admin() then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;

  select * into sub from public.subscription s where s.shop_id = confirm_payment.shop_id for update;
  if not found then
    raise sqlstate 'PT404' using message = 'This shop has no subscription yet.';
  end if;
  if sub.paid_until is distinct from seen_paid_until then
    return sub.paid_until;
  end if;

  update public.subscription s
  set status = 'active',
    paid_until = (
      case when s.paid_until + 3 >= today then s.paid_until else today - 1 end + interval '1 month'
    )::date,
    confirmed_by = private.me(),
    payment_note = nullif(btrim(confirm_payment.note), '')
  where s.shop_id = confirm_payment.shop_id
  returning s.paid_until into sub.paid_until;
  return sub.paid_until;
end;
$$;
revoke all on function public.confirm_payment from public, anon;
grant execute on function public.confirm_payment to authenticated, service_role;
