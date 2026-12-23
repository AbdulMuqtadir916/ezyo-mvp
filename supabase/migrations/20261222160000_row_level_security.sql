-- Issue #4: who can read and change what (docs/06-security.md).
--
-- Everyone who logs in uses the database role "authenticated". Which person they are
-- comes from the Firebase token: its "sub" is profiles.firebase_uid.
-- Grants decide which actions and columns are open at all, policies decide which rows.
--
-- The catalogue and orders have rules that no policy can check, so nobody writes to
-- those tables directly. Database functions do it, after checking the permission. Adding
-- staff and saving a push token go through a function too.

-- Who is asking --------------------------------------------------------------

create function private.me()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.profiles where firebase_uid = (auth.jwt() ->> 'sub');
$$;

create function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = private.me() and is_super_admin
  );
$$;

create function private.my_shops()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.shop where owner_user_id = private.me();
$$;

-- Owners can do everything in their shop. Staff need the box ticked.
create function private.shops_where_i_can(permission public.shop_permission)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select private.my_shops()
  union
  select s.shop_id from public.staff_member s
  where s.user_id = private.me()
    and s.permissions @> jsonb_build_object(shops_where_i_can.permission::text, true);
$$;

-- An owner's staff, and the customers who ordered from a shop whose orders I can view.
create function private.people_i_deal_with()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.user_id from public.staff_member s
  where s.shop_id in (select private.my_shops())
  union
  select o.customer_id from public."order" o
  where o.shop_id in (select private.shops_where_i_can('orders.view'));
$$;

-- R8: hiding a category hides everything below it.
create function private.is_node_visible(node_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with recursive up as (
    select n.parent_id, n.is_hidden from public.catalog_node n
    where n.id = is_node_visible.node_id
    union all
    select p.parent_id, p.is_hidden from up
    join public.catalog_node p on p.id = up.parent_id
  )
  select not coalesce(bool_or(up.is_hidden), true) from up;
$$;

-- Actions and columns ---------------------------------------------------------

-- Nothing is open before login.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

-- No firebase_uid or referred_by_shop: a shop must not see which shop sent a customer.
grant select (id, phone, name, is_super_admin), insert (phone, name), update (name)
  on public.profiles to authenticated;
grant select, insert, update, delete on public.customer_address to authenticated;
grant select, delete on public.device to authenticated;
grant select, insert, update, delete on public.shop_category to authenticated;
grant select, insert, update on public.shop to authenticated;
grant select, delete, update (role_preset, permissions, receives_order_alerts)
  on public.staff_member to authenticated;
grant select, insert, update on public.subscription to authenticated;
grant select on public.catalog_node to authenticated;
grant select on public.product_details to authenticated;
grant select, insert, update, delete on public.size_template to authenticated;
grant select on public.size_variant to authenticated;
grant select on public.weight_config to authenticated;
grant select on public."order" to authenticated;
grant select on public.order_item to authenticated;
grant select on public.order_event to authenticated;
grant select on public.activity_log to authenticated;
grant select, update on public.app_setting to authenticated;

revoke all on function public.child_kind(public.catalog_node) from public, anon;
grant execute on function public.child_kind(public.catalog_node) to authenticated, service_role;

-- People ---------------------------------------------------------------------

create policy "Read yourself and the people you deal with"
  on public.profiles for select to authenticated
  using (
    id = (select private.me())
    or id in (select private.people_i_deal_with())
    or (select private.is_super_admin())
  );
create policy "Super Admin adds owners by phone number"
  on public.profiles for insert to authenticated
  with check ((select private.is_super_admin()));
create policy "Change your own name"
  on public.profiles for update to authenticated
  using (id = (select private.me()))
  with check (id = (select private.me()));

create policy "Your own addresses"
  on public.customer_address for all to authenticated
  using (user_id = (select private.me()))
  with check (user_id = (select private.me()));

create policy "Read your own devices"
  on public.device for select to authenticated
  using (user_id = (select private.me()));
create policy "Remove your own devices"
  on public.device for delete to authenticated
  using (user_id = (select private.me()));

-- Shops ----------------------------------------------------------------------

create policy "Everyone logged in reads shop categories"
  on public.shop_category for select to authenticated
  using ((select private.me()) is not null);
create policy "Super Admin adds shop categories"
  on public.shop_category for insert to authenticated
  with check ((select private.is_super_admin()));
create policy "Super Admin changes shop categories"
  on public.shop_category for update to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));
create policy "Super Admin deletes shop categories"
  on public.shop_category for delete to authenticated
  using ((select private.is_super_admin()));

create policy "Everyone logged in reads shops"
  on public.shop for select to authenticated
  using ((select private.me()) is not null);
create policy "Super Admin adds shops"
  on public.shop for insert to authenticated
  with check ((select private.is_super_admin()));
create policy "Owners change their shop, Super Admin changes any"
  on public.shop for update to authenticated
  using (id in (select private.my_shops()) or (select private.is_super_admin()))
  with check (id in (select private.my_shops()) or (select private.is_super_admin()));

create function private.refuse_unless_super_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and not private.is_super_admin() then
    raise insufficient_privilege using message = 'Only the Super Admin can change this.';
  end if;
  return new;
end;
$$;
create trigger protect_shop_setup
  before update on public.shop
  for each row
  when (
    (new.id, new.code, new.name, new.owner_user_id, new.shop_category_id)
    is distinct from
    (old.id, old.code, old.name, old.owner_user_id, old.shop_category_id)
  )
  execute function private.refuse_unless_super_admin();

create policy "Staff read their own row, owners read their staff"
  on public.staff_member for select to authenticated
  using (
    user_id = (select private.me())
    or shop_id in (select private.my_shops())
    or (select private.is_super_admin())
  );
create policy "Owners change staff"
  on public.staff_member for update to authenticated
  using (shop_id in (select private.my_shops()))
  with check (shop_id in (select private.my_shops()));
create policy "Owners remove staff"
  on public.staff_member for delete to authenticated
  using (shop_id in (select private.my_shops()));

-- By phone number, never by id. Ids are easy to find (every shop shows its owner's), and
-- an owner reads the phone numbers of their staff.
create function public.add_staff(
  shop_id uuid, phone text, role_preset public.staff_role_preset,
  permissions jsonb default '{}', receives_order_alerts boolean default false
)
returns public.staff_member
language plpgsql
security definer
set search_path = ''
as $$
declare
  person_id uuid;
  added public.staff_member;
begin
  if not exists (select 1 from private.my_shops() mine where mine = add_staff.shop_id) then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;

  insert into public.profiles (phone) values (add_staff.phone) on conflict do nothing;
  select p.id into person_id from public.profiles p where p.phone = add_staff.phone;

  insert into public.staff_member (shop_id, user_id, role_preset, permissions, receives_order_alerts)
  values (
    add_staff.shop_id, person_id, add_staff.role_preset, add_staff.permissions,
    add_staff.receives_order_alerts
  )
  returning * into added;
  return added;
end;
$$;
revoke all on function public.add_staff(uuid, text, public.staff_role_preset, jsonb, boolean)
  from public, anon;
grant execute on function public.add_staff(uuid, text, public.staff_role_preset, jsonb, boolean)
  to authenticated, service_role;

create policy "Owners read their subscription"
  on public.subscription for select to authenticated
  using (shop_id in (select private.my_shops()) or (select private.is_super_admin()));
create policy "Super Admin starts subscriptions"
  on public.subscription for insert to authenticated
  with check ((select private.is_super_admin()));
create policy "Super Admin changes subscriptions"
  on public.subscription for update to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));

-- Catalogue ------------------------------------------------------------------

create policy "Customers read what is not hidden, shop staff read everything"
  on public.catalog_node for select to authenticated
  using (
    shop_id in (select private.shops_where_i_can('catalogue.edit'))
    or shop_id in (select private.shops_where_i_can('stock.edit'))
    or (select private.is_super_admin())
    or ((select private.me()) is not null and private.is_node_visible(id))
  );

-- These follow the product: the inner query only finds nodes you can read.
create policy "Read the details of products you can see"
  on public.product_details for select to authenticated
  using (exists (select 1 from public.catalog_node n where n.id = node_id));
create policy "Read the sizes of products you can see"
  on public.size_variant for select to authenticated
  using (exists (select 1 from public.catalog_node n where n.id = product_node_id));
create policy "Read the weights of products you can see"
  on public.weight_config for select to authenticated
  using (exists (select 1 from public.catalog_node n where n.id = product_node_id));

create policy "Everyone logged in reads presets, shop staff read their lists"
  on public.size_template for select to authenticated
  using (
    (owner_shop_id is null and (select private.me()) is not null)
    or owner_shop_id in (select private.shops_where_i_can('catalogue.edit'))
    or (select private.is_super_admin())
  );
create policy "Super Admin adds presets, shop staff add their lists"
  on public.size_template for insert to authenticated
  with check (
    owner_shop_id in (select private.shops_where_i_can('catalogue.edit'))
    or (owner_shop_id is null and (select private.is_super_admin()))
  );
create policy "Super Admin changes presets, shop staff change their lists"
  on public.size_template for update to authenticated
  using (
    owner_shop_id in (select private.shops_where_i_can('catalogue.edit'))
    or (owner_shop_id is null and (select private.is_super_admin()))
  )
  with check (
    owner_shop_id in (select private.shops_where_i_can('catalogue.edit'))
    or (owner_shop_id is null and (select private.is_super_admin()))
  );
create policy "Super Admin deletes presets, shop staff delete their lists"
  on public.size_template for delete to authenticated
  using (
    owner_shop_id in (select private.shops_where_i_can('catalogue.edit'))
    or (owner_shop_id is null and (select private.is_super_admin()))
  );

-- Orders ---------------------------------------------------------------------

create policy "Customers read their orders, shops read theirs"
  on public."order" for select to authenticated
  using (
    customer_id = (select private.me())
    or shop_id in (select private.shops_where_i_can('orders.view'))
    or (select private.is_super_admin())
  );
create policy "Read the items of orders you can see"
  on public.order_item for select to authenticated
  using (exists (select 1 from public."order" o where o.id = order_id));
create policy "Read the history of orders you can see"
  on public.order_event for select to authenticated
  using (exists (select 1 from public."order" o where o.id = order_id));

-- Platform -------------------------------------------------------------------

create policy "Owners read their shop's log"
  on public.activity_log for select to authenticated
  using (shop_id in (select private.my_shops()) or (select private.is_super_admin()));

create policy "Everyone logged in reads settings"
  on public.app_setting for select to authenticated
  using ((select private.me()) is not null);
create policy "Super Admin changes settings"
  on public.app_setting for update to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));
comment on table public.app_setting is
  'Everyone logged in can read this. Never put a secret here.';

-- First login ----------------------------------------------------------------

-- The app calls this after every OTP login. The first time, it makes the profile, or
-- links the one made when this phone number was added as an owner or staff member.
-- Firebase keeps one account per phone number, so a new account with a known number
-- means the old account is gone, and the profile moves to the new one.
create function public.ensure_profile(shop_code text default null)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  login_id text := auth.jwt() ->> 'sub';
  login_phone text := auth.jwt() ->> 'phone_number';
  person public.profiles;
begin
  select * into person from public.profiles p where p.firebase_uid = login_id;
  if found then
    -- Someone else may get the old number one day. It must not open this profile then.
    if person.phone <> login_phone then
      update public.profiles p set phone = login_phone where p.id = person.id
      returning * into person;
    end if;
    return person;
  end if;

  if login_id is null or login_phone is null then
    raise insufficient_privilege using message = 'Log in with your phone number first.';
  end if;

  insert into public.profiles (firebase_uid, phone, referred_by_shop)
  values (
    login_id,
    login_phone,
    (select s.id from public.shop s where s.code = ensure_profile.shop_code)
  )
  on conflict (phone) do update set firebase_uid = excluded.firebase_uid
  returning * into person;
  return person;
end;
$$;
revoke all on function public.ensure_profile(text) from public, anon;
grant execute on function public.ensure_profile(text) to authenticated, service_role;

-- Push -----------------------------------------------------------------------

-- A token belongs to one browser. When someone else logs in there, it moves to them, and
-- the first person's alerts stop going to that phone.
create function public.register_device(token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.me() is null then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;
  insert into public.device (user_id, fcm_token) values (private.me(), register_device.token)
  on conflict (fcm_token) do update set user_id = excluded.user_id, last_seen_at = now();
end;
$$;
revoke all on function public.register_device(text) from public, anon;
grant execute on function public.register_device(text) to authenticated, service_role;

-- Catalogue photos -----------------------------------------------------------

-- Anyone can view a photo. The path starts with the shop id: <shop_id>/<name>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catalogue-images', 'catalogue-images', true, 2 * 1024 * 1024,
  '{image/jpeg,image/png,image/webp}'
);
create policy "Shop staff add catalogue photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'catalogue-images'
    and (storage.foldername(name))[1] in (
      select id::text from private.shops_where_i_can('catalogue.edit') id
    )
  );
create policy "Shop staff list their catalogue photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'catalogue-images'
    and (storage.foldername(name))[1] in (
      select id::text from private.shops_where_i_can('catalogue.edit') id
    )
  );
create policy "Shop staff delete their catalogue photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'catalogue-images'
    and (storage.foldername(name))[1] in (
      select id::text from private.shops_where_i_can('catalogue.edit') id
    )
  );
