-- Issue #95, part 1: a kind of shop has a picture, a place in the list, words that find it,
-- and can be hidden. The design is in docs/10-catalogue-portal.md.

alter table public.shop_category
  -- Uploaded by a Super Admin. Until then the app shows a picture of its own.
  add column image_url text check (image_url ~ '^ezyo/[A-Za-z0-9_-]+\.(jpg|png|webp)$'),
  add column sort_order integer not null default 0,
  -- Not offered for a new shop, and not shown to customers. Its shops keep working.
  add column is_hidden boolean not null default false,
  -- When no shop nearby is of this kind, customers get the shops that have a category with
  -- one of these in its name. Without words, the name itself counts.
  add column find_words text[] not null default '{}'
    check (array_position(find_words, null) is null and '' <> all (find_words));

-- Until now these had no row, but Home showed them to everyone without a place.
insert into public.shop_category (name) values ('Fruits'), ('Dairy'), ('Food'), ('General')
on conflict (name) do nothing;

-- The order and the words are those that the app had. Other kinds come after them.
update public.shop_category c set sort_order = l.place, find_words = l.words
from (
  select s.id, coalesce(t.words, '{}') as words,
    row_number() over (order by t.place nulls last, s.name) as place
  from public.shop_category s
  left join (values
    (1, 'Grocery', '{grocer,kirana}'::text[]),
    (2, 'Fruits', '{fruit,vegetable}'),
    (3, 'Dairy', '{dairy,milk}'),
    (4, 'Bakery', '{bak,cake,sweet}'),
    (5, 'Meat and fish', '{meat,chicken,fish,mutton}'),
    (6, 'Food', '{restaurant,food,tiffin}'),
    (7, 'General', '{general}')
  ) as t (place, name, words) on t.name = s.name
) l
where c.id = l.id;

-- For the Super Admin ------------------------------------------------------------

-- category_ids go from first to last. Kinds that are not in it come after them.
create function public.reorder_shop_categories(category_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;

  update public.shop_category c set sort_order = l.place
  from (
    select s.id, row_number() over (
      order by array_position(category_ids, s.id), s.sort_order, s.name
    ) as place
    from public.shop_category s
  ) l
  where c.id = l.id and c.sort_order <> l.place;
end;
$$;
revoke all on function public.reorder_shop_categories from public, anon;
grant execute on function public.reorder_shop_categories to authenticated, service_role;

-- As before, but a shop cannot get a kind that is hidden. One that has it already keeps it.
create or replace function public.save_shop(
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
  if exists (
    select 1 from public.shop_category c where c.id = save_shop.shop_category_id and c.is_hidden
  ) and not exists (
    select 1 from public.shop s
    where s.id = save_shop.shop_id and s.shop_category_id = save_shop.shop_category_id
  ) then
    perform private.refuse('category', 'This category is hidden. Choose another one.');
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

-- Ezyo's own photos are in the folder "ezyo", where shops have the folder with their id.
create policy "Super Admin adds photos of Ezyo"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'catalogue-images' and (storage.foldername(name))[1] = 'ezyo'
    and (select private.is_super_admin())
  );
create policy "Super Admin lists photos of Ezyo"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'catalogue-images' and (storage.foldername(name))[1] = 'ezyo'
    and (select private.is_super_admin())
  );
create policy "Super Admin deletes photos of Ezyo"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'catalogue-images' and (storage.foldername(name))[1] = 'ezyo'
    and (select private.is_super_admin())
  );

-- For customers --------------------------------------------------------------------

-- For Home before it knows a place. Works without signing in.
create function public.shown_shop_categories()
returns table (id uuid, name text, image_url text, sort_order integer, find_words text[])
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.image_url, c.sort_order, c.find_words
  from public.shop_category c
  where not c.is_hidden
  order by c.sort_order, c.name;
$$;
revoke all on function public.shown_shop_categories from public;
grant execute on function public.shown_shop_categories to anon, authenticated, service_role;

-- As before, with more about the kind of shop. New columns in an answer need a new function.
drop function public.nearby_shops(double precision, double precision);
create function public.nearby_shops(lat double precision, lng double precision)
returns table (
  id uuid,
  name text,
  category text,
  distance_km double precision,
  is_open boolean,
  min_order_value integer,
  delivery_fee integer,
  free_delivery_above integer,
  category_id uuid,
  category_image_url text,
  category_sort_order integer,
  category_is_hidden boolean,
  category_find_words text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.name, c.name, d.km, o.is_open,
    s.min_order_value, s.delivery_fee, s.free_delivery_above,
    c.id, c.image_url, c.sort_order, c.is_hidden, c.find_words
  from public.shop s
  join public.shop_category c on c.id = s.shop_category_id
  cross join lateral (
    select private.distance_km(nearby_shops.lat, nearby_shops.lng, s.lat, s.lng) as km
  ) d
  cross join lateral (select private.is_shop_open(s.opening_hours) as is_open) o
  where d.km <= s.delivery_radius_km
    and private.is_shop_live(s.id)
  order by o.is_open desc, d.km, s.name;
$$;
revoke all on function public.nearby_shops(double precision, double precision) from public;
grant execute on function public.nearby_shops(double precision, double precision)
  to anon, authenticated, service_role;
