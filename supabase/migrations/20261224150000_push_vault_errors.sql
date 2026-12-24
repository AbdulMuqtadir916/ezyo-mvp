-- Issue #24: a Vault that cannot be read must not stop an order.
--
-- 20261224140000_push.sql read the Vault in "declare". Those lines run before the block starts,
-- so its exception handler did not catch their errors. Here they are read after "begin".
create or replace function private.ask_for_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  url := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'push_url');
  secret := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'push_secret');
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
