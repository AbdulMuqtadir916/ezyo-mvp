-- Issue #24: every change of an order asks the app to send the push alerts for it.
--
-- The browser changes orders through database functions, and the timeout job has no browser at
-- all. So the database is the one place that sees every change. It cannot call Firebase
-- itself: it calls /api/hooks/order-event, which does.
--
-- The address and the secret are in the Vault, not in this file (supabase/README.md). Without
-- them nothing is sent. pg_net calls after the commit, so a failed push undoes nothing.
create extension if not exists pg_net;
create extension if not exists supabase_vault with schema vault;

create function private.ask_for_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'push_url');
  secret text := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'push_secret');
begin
  if url is not null and secret is not null then
    perform net.http_post(
      url => url,
      body => jsonb_build_object('event_id', new.id),
      headers => jsonb_build_object('content-type', 'application/json', 'authorization', 'Bearer ' || secret),
      timeout_milliseconds => 30000
    );
  end if;
  return null;
exception when others then
  raise warning 'No push for order event %: %', new.id, sqlerrm;
  return null;
end;
$$;
revoke all on function private.ask_for_push from public;
create trigger ask_for_push
  after insert on public.order_event
  for each row execute function private.ask_for_push();

-- An event is pushed once, also when the call comes twice.
create table private.pushed_event (
  event_id uuid primary key references public.order_event (id) on delete cascade,
  pushed_at timestamptz not null default now()
);
alter table private.pushed_event enable row level security;
revoke all on private.pushed_event from public, anon, authenticated;

-- What happened, and the phones on both sides. For the app's server only: it shows the push
-- tokens of other people. On the side of the shop these are the owner and the staff with
-- alerts on, and no one else. Null when the event was pushed already.
create function public.push_for_event(event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.pushed_event (event_id)
  select e.id from public.order_event e where e.id = push_for_event.event_id
  on conflict do nothing;
  if not found then
    return null;
  end if;

  return (
    select jsonb_build_object(
      'order_id', o.id,
      'from_status', e.from_status,
      'to_status', e.to_status,
      'cancelled_by', o.cancelled_by,
      'reason', coalesce(o.reject_reason, o.cancel_reason),
      'grand_total', o.grand_total,
      'shop_name', s.name,
      'customer_tokens', (
        select coalesce(jsonb_agg(d.fcm_token), '[]') from public.device d where d.user_id = o.customer_id
      ),
      'shop_tokens', (
        select coalesce(jsonb_agg(d.fcm_token), '[]') from public.device d
        where d.user_id = s.owner_user_id
          or d.user_id in (
            select m.user_id from public.staff_member m where m.shop_id = s.id and m.receives_order_alerts
          )
      )
    )
    from public.order_event e
    join public."order" o on o.id = e.order_id
    join public.shop s on s.id = o.shop_id
    where e.id = push_for_event.event_id
  );
end;
$$;
revoke all on function public.push_for_event from public, anon, authenticated;
grant execute on function public.push_for_event to service_role;
