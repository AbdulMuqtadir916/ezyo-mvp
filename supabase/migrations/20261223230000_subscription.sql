-- Issue #32: the owner sees what the shop pays Ezyo, and says when it is paid (ADR-013).
-- When customers stop seeing a shop depends on paid_until alone: private.is_shop_live.

-- Where the owners send the money. Everyone logged in can read it, and the Super Admin
-- changes it. Made up: put the real one in before the first shop pays.
insert into public.app_setting (key, value) values
  ('ezyo_upi_id', 'ezyo@example'),
  ('ezyo_upi_name', 'Ezyo');

-- "Paid, notify Ezyo". Ezyo looks for the money, and adds a month when it is there (issue
-- #30). Until then paid_until stays as it is, so a shop that is hidden stays hidden.
create function public.mark_subscription_paid(shop_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_owner(shop_id);

  update public.subscription s
  set status = 'payment_sent',
    -- The same tap again keeps the first time.
    owner_marked_paid_at = case s.status when 'payment_sent' then s.owner_marked_paid_at else now() end
  where s.shop_id = mark_subscription_paid.shop_id;
  if not found then
    raise sqlstate 'PT404' using message = 'Your shop has no subscription yet. Ask Ezyo to start it.';
  end if;
end;
$$;

revoke all on function public.mark_subscription_paid from public, anon;
grant execute on function public.mark_subscription_paid to authenticated, service_role;

-- paid_until is the last paid day, in India. When the owner has already paid for the next
-- month, the subscription goes on waiting for Ezyo.
create function private.end_subscriptions()
returns void
language sql
set search_path = ''
as $$
  update public.subscription s set status = 'lapsed'
  where s.status = 'active' and s.paid_until < (now() at time zone 'Asia/Kolkata')::date;
$$;

-- Five minutes after midnight in India. The schedule is in UTC.
select cron.schedule('end-subscriptions', '35 18 * * *', 'select private.end_subscriptions()');
