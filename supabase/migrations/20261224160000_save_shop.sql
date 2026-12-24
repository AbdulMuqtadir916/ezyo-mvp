-- Issue #29: the Super Admin adds a shop with its owner and subscription in one go, or
-- changes one. The owner is a phone number: the first login with it finds the shop.
--
-- shop_id is made by the app when the form opens, so a second tap changes the shop that the
-- first one added.
create function public.save_shop(
  shop_id uuid, code text, name text, shop_category_id uuid, address text,
  lat double precision, lng double precision, owner_phone text, monthly_amount integer,
  owner_name text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
begin
  if not private.is_super_admin() then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;

  if exists (select 1 from public.shop s where s.code = save_shop.code and s.id <> save_shop.shop_id) then
    perform private.refuse('code', 'Another shop has this code already.');
  end if;

  insert into public.profiles (phone) values (save_shop.owner_phone) on conflict do nothing;
  select p.id into owner_id from public.profiles p where p.phone = save_shop.owner_phone;
  -- The app opens one shop for each person, so a second one could never be reached.
  if exists (select 1 from public.shop s where s.owner_user_id = owner_id and s.id <> save_shop.shop_id) then
    perform private.refuse('owner', 'This number already owns another shop.');
  end if;
  -- A name that the person has already stays.
  update public.profiles p set name = btrim(save_shop.owner_name)
  where p.id = owner_id and p.name is null and btrim(save_shop.owner_name) <> '';

  insert into public.shop as s (id, code, name, shop_category_id, address, lat, lng, owner_user_id)
  values (
    save_shop.shop_id, save_shop.code, btrim(save_shop.name), save_shop.shop_category_id,
    btrim(save_shop.address), save_shop.lat, save_shop.lng, owner_id
  )
  on conflict (id) do update set
    code = excluded.code, name = excluded.name, shop_category_id = excluded.shop_category_id,
    address = excluded.address, lat = excluded.lat, lng = excluded.lng,
    owner_user_id = excluded.owner_user_id;

  -- A new shop has not paid yet, so customers do not see it.
  insert into public.subscription as sub (shop_id, monthly_amount)
  values (save_shop.shop_id, save_shop.monthly_amount)
  on conflict on constraint subscription_pkey do update set monthly_amount = excluded.monthly_amount
  where sub.monthly_amount <> excluded.monthly_amount;
end;
$$;
revoke all on function public.save_shop from public, anon;
grant execute on function public.save_shop to authenticated, service_role;
