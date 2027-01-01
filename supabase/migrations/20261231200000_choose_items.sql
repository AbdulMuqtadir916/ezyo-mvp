-- Issue #95, part 3: a shop chooses from Ezyo's ready-made list and fills in the prices. The
-- design is in docs/10-catalogue-portal.md.
--
-- A shop gets a copy: changing Ezyo's list later does not change the shop. An item without a
-- price waits in a table of its own, so customers can never get it.

-- What a shop copied ------------------------------------------------------------------------------

-- The item or category of Ezyo's list that this was copied from. No foreign key: it has to
-- outlive that item, so that a second copy is still recognised.
alter table public.catalog_node add column from_list_node_id uuid;
create unique index catalog_node_from_list_idx
  on public.catalog_node (shop_id, from_list_node_id);

-- A full copy, for the same reason.
create table public.waiting_item (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shop (id) on delete restrict,
  from_list_node_id uuid not null,
  -- The categories above it, from the top: [{"id": "…", "name": "Mutton", "image_url": null}]
  path jsonb not null default '[]' check (jsonb_typeof(path) = 'array'),
  name text not null check (btrim(name) <> ''),
  image_urls text[] not null default '{}' check (private.are_photos_of_ezyo(image_urls)),
  brand text,
  unit text not null check (btrim(unit) <> ''),
  variant_mode public.variant_mode not null,
  size_template_id uuid references public.size_template (id) on delete restrict,
  sizes text[] not null default '{}',
  min_qty numeric(8, 3) check (min_qty > 0),
  max_qty numeric(8, 3) check (max_qty >= min_qty),
  step numeric(8, 3) check (step > 0),
  sort_order integer not null,
  created_at timestamptz not null default now(),
  unique (shop_id, from_list_node_id),
  constraint waiting_item_weight_check check (
    num_nonnulls(min_qty, max_qty, step) = case variant_mode when 'weight' then 3 else 0 end
    and (variant_mode <> 'weight' or unit in ('kg', 'litre'))
  ),
  constraint waiting_item_sizes_check check (
    (variant_mode = 'size') = (size_template_id is not null)
    and (variant_mode = 'size') = (cardinality(sizes) > 0)
  )
);
create index waiting_item_order_idx on public.waiting_item (shop_id, sort_order);
create index waiting_item_size_template_idx on public.waiting_item (size_template_id);

alter table public.waiting_item enable row level security;
revoke all on public.waiting_item from anon, authenticated;
grant select on public.waiting_item to authenticated;
create policy "People who edit products see what needs a price"
  on public.waiting_item for select to authenticated
  using (
    shop_id in (select private.shops_where_i_can('catalogue.edit'))
    or (select private.is_super_admin())
  );

create trigger log_change
  after insert or update or delete on public.waiting_item
  for each row execute function private.log_change();

create or replace function private.activity_type(entity text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when entity in ('order', 'order_item') then 'orders'
    when entity in ('catalog_node', 'product_details', 'size_variant', 'weight_config',
      'size_template', 'list_node', 'list_item', 'waiting_item') then 'products'
    when entity = 'staff_member' then 'staff'
    when entity = 'subscription' then 'subscription'
    else 'shop'
  end
$$;

-- As before, now also for the items that wait for a price.
create or replace function private.keep_used_sizes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  gone text[] := array(select unnest(old."values") except select unnest(new."values"));
  used text;
begin
  select string_agg(distinct u.label, ', ') into used
  from (
    select v.label from public.size_variant v where v.size_template_id = old.id
    union all
    select unnest(i.sizes) from public.list_item i where i.size_template_id = old.id
    union all
    select unnest(w.sizes) from public.waiting_item w where w.size_template_id = old.id
  ) u
  where u.label = any (gone);
  if used is not null then
    perform private.refuse('sizes',
      format('Products still use %s, so that has to stay in the list.', used));
  end if;
  return new;
end;
$$;

-- Photos: from the folder of the shop, or Ezyo's own, which a copied item shares.
create or replace function private.are_photos_of(shop_id uuid, paths text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select not exists (
    select 1 from unnest(paths) path
    where path is null
      or path !~ ('^(' || shop_id || '|ezyo)/[A-Za-z0-9_-]+\.(jpg|png|webp)$')
  );
$$;

-- Shared code behind the permission check ------------------------------------------------------------

-- The next two do not ask who is calling, so only the functions below may use them.
create function private.lock_shop(in_shop uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select 1 from public.shop s where s.id = in_shop for no key update;
$$;

create or replace function private.lock_catalogue(in_shop uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_shop(in_shop);
  perform private.require_permission(in_shop, 'catalogue.edit');
end;
$$;

create function private.insert_node(
  new_id uuid, in_shop uuid, parent_id uuid, type public.node_type, name text, image_urls text[],
  from_list uuid default null
)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node;
begin
  perform private.check_place(
    in_shop, parent_id, null, type, case type when 'category' then 1 else 0 end
  );
  insert into public.catalog_node
    (id, shop_id, parent_id, node_type, name, image_urls, depth, sort_order, from_list_node_id)
  values (
    new_id, in_shop, parent_id, type, btrim(name), image_urls,
    private.depth_inside(parent_id), private.bottom_of(in_shop, parent_id), from_list
  )
  returning * into node;
  return node;
end;
$$;

create or replace function private.add_node(
  new_id uuid, in_shop uuid, parent_id uuid, type public.node_type, name text, image_urls text[]
)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node;
begin
  perform private.require_permission(in_shop, 'catalogue.edit');
  perform private.lock_catalogue(in_shop);

  -- The same tap sent twice: give back the item from the first one.
  select * into node from public.catalog_node n
  where n.id = new_id and n.shop_id = in_shop and n.node_type = type;
  if found then
    return node;
  end if;
  return private.insert_node(new_id, in_shop, parent_id, type, name, image_urls);
end;
$$;

-- Filling a shop is for the people who edit its products, and for Ezyo.
create function private.require_fill_permission(in_shop uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    perform private.require_permission(in_shop, 'catalogue.edit');
  elsif not exists (select 1 from public.shop s where s.id = in_shop) then
    raise sqlstate 'PT404' using message = 'This shop no longer exists.';
  end if;
end;
$$;

-- Where an item goes: into the shop's copy of its category, also when the seller renamed or
-- moved that. Categories that are missing are made. When the seller changed things so that it
-- does not fit there any more, it goes to the top level, which takes everything (R4).
create function private.place_from_list(
  in_shop uuid, path jsonb, out parent_id uuid, out moved boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  steps integer := jsonb_array_length(path);
  -- How many of them, from the top, are there already.
  known integer := 0;
  nearest public.catalog_node;
begin
  moved := false;
  for step in reverse steps..1 loop
    select * into nearest from public.catalog_node n
    where n.shop_id = in_shop and n.node_type = 'category'
      and n.from_list_node_id = (path -> (step - 1) ->> 'id')::uuid;
    if found then
      known := step;
      exit;
    end if;
  end loop;

  if (known > 0 and exists (
    select 1 from private.why_not_here(
      nearest, null, (case when known < steps then 'category' else 'product' end)::public.node_type,
      steps - known
    )
  )) or exists (
    -- One of the missing ones is a product now.
    select 1 from jsonb_array_elements(path) with ordinality as p (category, place)
    join public.catalog_node n
      on n.shop_id = in_shop and n.from_list_node_id = (p.category ->> 'id')::uuid
    where p.place > known
  ) then
    moved := true;
    return;
  end if;

  parent_id := nearest.id;
  for step in known + 1..steps loop
    parent_id := (private.insert_node(
      gen_random_uuid(), in_shop, parent_id, 'category', path -> (step - 1) ->> 'name',
      array_remove(array[path -> (step - 1) ->> 'image_url'], null),
      (path -> (step - 1) ->> 'id')::uuid
    )).id;
  end loop;
end;
$$;

-- Makes a product of it, with the same id. The price counts for all its sizes. True when it had
-- to go to the top level.
create function private.sell_from_list(item public.waiting_item, price integer, mrp integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  place record;
begin
  select * into place from private.place_from_list(item.shop_id, item.path);
  perform private.save_details(
    private.insert_node(
      item.id, item.shop_id, place.parent_id, 'product', item.name, item.image_urls,
      item.from_list_node_id
    ),
    item.brand, item.unit,
    case item.variant_mode when 'none' then price end,
    mrp, true, item.size_template_id,
    case item.variant_mode when 'size' then (
      select jsonb_agg(jsonb_build_object('label', s.label, 'selling_price', price) order by s.place)
      from unnest(item.sizes) with ordinality as s (label, place)
    ) end,
    case item.variant_mode when 'weight' then jsonb_build_object(
      'unit', item.unit, 'price_per_unit', price,
      'min_qty', item.min_qty, 'max_qty', item.max_qty, 'step', item.step
    ) end
  );
  return place.moved;
end;
$$;

-- What is ticked and not in the shop yet, in the order of the list. ticks has only the ones that
-- were changed, {"<id>": true}: for each item the nearest one counts, itself or above it.
create function private.picked_from_list(
  in_shop uuid, start_with_all boolean, ticks jsonb, as_of timestamptz
)
returns table (item public.waiting_item, mrp integer)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive tree as (
    select
      n as node, '[]'::jsonb as path, c.image_url as picture, array[n.sort_order] as place,
      coalesce((ticks ->> n.id::text)::boolean, start_with_all) as ticked
    from public.shop s
    join public.shop_category c on c.id = s.shop_category_id
    join public.list_node n on n.shop_category_id = c.id and n.parent_id is null
    where s.id = in_shop
    union all
    select
      n,
      t.path || jsonb_build_object(
        'id', (t.node).id, 'name', (t.node).name, 'image_url', (t.node).image_urls[1]),
      -- An item without a photo gets the one of the nearest category that has one.
      coalesce((t.node).image_urls[1], t.picture),
      t.place || n.sort_order,
      coalesce((ticks ->> n.id::text)::boolean, t.ticked)
    from tree t
    join public.list_node n
      on n.shop_category_id = (t.node).shop_category_id and n.parent_id = (t.node).id
  )
  select
    row(
      gen_random_uuid(), in_shop, (t.node).id, t.path, (t.node).name,
      case when cardinality((t.node).image_urls) > 0
        then (t.node).image_urls else array_remove(array[t.picture], null) end,
      i.brand, i.unit, i.variant_mode, i.size_template_id, i.sizes, i.min_qty, i.max_qty, i.step,
      coalesce((select max(w.sort_order) from public.waiting_item w where w.shop_id = in_shop), 0)
        + row_number() over (order by t.place, (t.node).name),
      now()
    )::public.waiting_item,
    i.mrp
  from tree t
  join public.list_item i on i.node_id = (t.node).id
  where t.ticked and (t.node).published_at <= as_of
    and not exists (
      select 1 from public.catalog_node n
      where n.shop_id = in_shop and n.from_list_node_id = (t.node).id
    )
    and not exists (
      select 1 from public.waiting_item w
      where w.shop_id = in_shop and w.from_list_node_id = (t.node).id
    )
  order by t.place, (t.node).name;
$$;

revoke all on function
  private.lock_shop, private.insert_node, private.place_from_list, private.sell_from_list,
  private.picked_from_list
from public;

-- For the seller and the Super Admin -----------------------------------------------------------------------

-- One level of the list for this shop: {"as_of": "…", "is_empty": true, "nodes": […]}. Only what
-- is published, and categories only when something published is inside. Send as_of along with the
-- next calls: what is published later is then left out. is_empty means that the shop has nothing.
create function public.list_for_shop(
  shop_id uuid, parent_id uuid default null, as_of timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  until timestamptz := coalesce(as_of, now());
  answer jsonb;
begin
  perform private.require_fill_permission(shop_id);

  with recursive items as (
    select n.id, n.parent_id, (
      exists (
        select 1 from public.catalog_node c
        where c.shop_id = list_for_shop.shop_id and c.from_list_node_id = n.id
      ) or exists (
        select 1 from public.waiting_item w
        where w.shop_id = list_for_shop.shop_id and w.from_list_node_id = n.id
      )
    ) as is_there
    from public.shop s
    join public.list_node n on n.shop_category_id = s.shop_category_id
    where s.id = list_for_shop.shop_id and n.node_type = 'product' and n.published_at <= until
  ),
  -- Every item, once for itself and once for each category above it.
  up as (
    select i.id, i.parent_id, i.is_there from items i
    union all
    select n.id, n.parent_id, u.is_there from up u
    join public.list_node n on n.id = u.parent_id
  ),
  counts as (
    select u.id, count(*) filter (where not u.is_there) as available,
      count(*) filter (where u.is_there) as in_shop
    from up u
    where u.parent_id is not distinct from list_for_shop.parent_id
    group by u.id
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', n.id, 'name', n.name, 'image_url', n.image_urls[1],
      'available', k.available, 'in_shop', k.in_shop,
      -- Null for a category.
      'details', case when i.node_id is not null then to_jsonb(i) - '{node_id,shop_category_id}'::text[] end
    ) order by n.sort_order, n.name
  ), '[]') into answer
  from counts k
  join public.list_node n on n.id = k.id
  left join public.list_item i on i.node_id = n.id;

  return jsonb_build_object(
    'as_of', until,
    'is_empty', not exists (
      select 1 from public.catalog_node n
      where n.shop_id = list_for_shop.shop_id and n.node_type = 'product'
    ) and not exists (
      select 1 from public.waiting_item w where w.shop_id = list_for_shop.shop_id
    ),
    'nodes', answer
  );
end;
$$;

-- Copies what is ticked. An item with an MRP is for sale at that price at once, the others wait
-- for a price. What the shop has already is skipped, so saving twice changes nothing. It returns
-- {"added": 3, "waiting": 57}.
create function public.fill_shop(
  shop_id uuid, start_with_all boolean, changed_ticks jsonb, as_of timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  picked record;
  added integer := 0;
  waiting integer;
begin
  perform private.require_fill_permission(shop_id);
  perform private.lock_shop(shop_id);
  perform private.require_fill_permission(shop_id);

  insert into public.waiting_item
  select (p.item).* from private.picked_from_list(shop_id, start_with_all, changed_ticks, as_of) p
  where p.mrp is null;
  get diagnostics waiting = row_count;

  for picked in
    select p.item, p.mrp from private.picked_from_list(shop_id, start_with_all, changed_ticks, as_of) p
    where p.mrp is not null
  loop
    perform private.sell_from_list(picked.item, picked.mrp, picked.mrp);
    added := added + 1;
  end loop;
  return jsonb_build_object('added', added, 'waiting', waiting);
end;
$$;

-- The price of a product, when there is only one. Null when its sizes have different prices.
create function private.only_price(product_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when min(p.price) = max(p.price) then min(p.price) end
  from (
    select d.selling_price as price from public.product_details d where d.node_id = product_id
    union all
    select v.selling_price from public.size_variant v where v.product_node_id = product_id
    union all
    select w.price_per_unit from public.weight_config w where w.product_node_id = product_id
  ) p;
$$;
revoke all on function private.only_price from public;

-- The product keeps the id of the waiting item, so a second tap finds the product of the first.
-- It returns the price that is saved now, which is another one when somebody was first:
-- {"price": 40000, "moved": false}. To correct a price, send the one that it replaces as well.
-- moved: it went to the top level, because the shop's category does not take it any more.
create function public.price_waiting_item(id uuid, price integer, replaces integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Only what came from Ezyo's list: a Super Admin may not change the shop's own products.
  in_shop uuid := coalesce(
    (select w.shop_id from public.waiting_item w where w.id = price_waiting_item.id),
    (select n.shop_id from public.catalog_node n
      where n.id = price_waiting_item.id and n.node_type = 'product'
        and n.from_list_node_id is not null)
  );
  item public.waiting_item;
  moved boolean := false;
begin
  if in_shop is null then
    raise sqlstate 'PT404' using message = 'This item no longer exists.';
  end if;
  perform private.require_fill_permission(in_shop);
  perform private.lock_shop(in_shop);
  perform private.require_fill_permission(in_shop);
  if price is null or price <= 0 then
    perform private.refuse('price', 'Enter a price above zero.');
  end if;

  delete from public.waiting_item w where w.id = price_waiting_item.id returning * into item;
  if found then
    moved := private.sell_from_list(item, price, null);
  elsif not exists (select 1 from public.catalog_node n where n.id = price_waiting_item.id) then
    raise sqlstate 'PT404' using message = 'This item no longer exists.';
  elsif replaces = private.only_price(id) then
    update public.product_details d set selling_price = price
    where d.node_id = price_waiting_item.id and d.variant_mode = 'none';
    -- A size without an MRP of its own has its price there.
    update public.size_variant v
    set selling_price = price, mrp = case v.mrp when replaces then price else v.mrp end
    where v.product_node_id = price_waiting_item.id;
    update public.weight_config w set price_per_unit = price
    where w.product_node_id = price_waiting_item.id;
  end if;
  return jsonb_build_object('price', private.only_price(id), 'moved', moved);
end;
$$;

-- "Don't sell", for one item or for a whole category. They can be chosen again later. What is gone
-- already is not an error.
create function public.drop_waiting_items(shop_id uuid, ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_fill_permission(shop_id);
  perform private.lock_shop(shop_id);
  perform private.require_fill_permission(shop_id);
  delete from public.waiting_item w
  where w.shop_id = drop_waiting_items.shop_id and w.id = any (ids);
end;
$$;

revoke all on function
  public.list_for_shop, public.fill_shop, public.price_waiting_item, public.drop_waiting_items
from public, anon;
grant execute on function
  public.list_for_shop, public.fill_shop, public.price_waiting_item, public.drop_waiting_items
to authenticated, service_role;
