-- Issue #95, part 2: Ezyo's ready-made lists, one tree for each kind of shop. The design is in
-- docs/10-catalogue-portal.md. Shops do not get anything from them yet: that is part 3.
--
-- As in the catalogue of a shop, the app changes them only through the functions below. Each
-- checks the permission, takes the lock of the list, checks the rules, and only then writes.

create table public.list_node (
  id uuid primary key default gen_random_uuid(),
  shop_category_id uuid not null references public.shop_category (id) on delete restrict,
  parent_id uuid,
  node_type public.node_type not null,
  name text not null check (btrim(name) <> ''),
  image_urls text[] not null default '{}',
  sort_order integer not null default 0,
  depth smallint not null,
  -- Empty means draft: shops do not get it. Only items have it.
  published_at timestamptz,
  unique (shop_category_id, id),
  -- The parent has to be in the same list.
  foreign key (shop_category_id, parent_id) references public.list_node (shop_category_id, id),
  constraint list_node_depth_check
    check (depth between 1 and case node_type when 'category' then 5 else 6 end),
  constraint list_node_images_check
    check (cardinality(image_urls) <= case node_type when 'category' then 1 else 5 end),
  constraint list_node_published_check check (published_at is null or node_type = 'product')
);
create index list_node_children_idx on public.list_node (shop_category_id, parent_id, sort_order);

-- Ezyo's own photos are in the folder "ezyo".
create function private.are_photos_of_ezyo(paths text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select not exists (
    select 1 from unnest(paths) path
    where path is null or path !~ '^ezyo/[A-Za-z0-9_-]+\.(jpg|png|webp)$'
  );
$$;
alter table public.list_node add constraint list_node_photos_check
  check (private.are_photos_of_ezyo(image_urls));

-- What an item is and how it is sold. The selling price is up to each shop.
create table public.list_item (
  -- No cascade, as in product_details: the log needs the name of the item.
  node_id uuid primary key,
  shop_category_id uuid not null,
  brand text,
  unit text not null check (btrim(unit) <> ''),
  variant_mode public.variant_mode not null default 'none',
  mrp integer check (mrp > 0),
  barcode text check (barcode ~ '^([0-9]{8}|[0-9]{12,14})$'),
  size_template_id uuid references public.size_template (id) on delete restrict,
  sizes text[] not null default '{}',
  min_qty numeric(8, 3) check (min_qty > 0),
  max_qty numeric(8, 3) check (max_qty >= min_qty),
  step numeric(8, 3) check (step > 0),
  foreign key (shop_category_id, node_id) references public.list_node (shop_category_id, id),
  -- One row for each item. Without this, the API gives it back as a list of rows.
  unique (shop_category_id, node_id),
  unique (shop_category_id, barcode),
  constraint list_item_weight_check check (
    num_nonnulls(min_qty, max_qty, step) = case variant_mode when 'weight' then 3 else 0 end
    and (variant_mode <> 'weight' or unit in ('kg', 'litre'))
  ),
  constraint list_item_sizes_check check (
    (variant_mode = 'size') = (size_template_id is not null)
    and (variant_mode = 'size') = (cardinality(sizes) > 0)
  ),
  constraint list_item_pack_check
    check (variant_mode = 'none' or num_nonnulls(mrp, barcode) = 0)
);
create index list_item_size_template_idx on public.list_item (size_template_id);

-- Who may read them: shops get published items through a function, in part 3.
alter table public.list_node enable row level security;
alter table public.list_item enable row level security;
revoke all on public.list_node, public.list_item from anon, authenticated;
grant select on public.list_node, public.list_item to authenticated;
create policy "Super Admin reads the lists of Ezyo"
  on public.list_node for select to authenticated using ((select private.is_super_admin()));
create policy "Super Admin reads the lists of Ezyo"
  on public.list_item for select to authenticated using ((select private.is_super_admin()));

-- The activity log ---------------------------------------------------------------------------

create trigger log_change
  after insert or delete or update of
    parent_id, node_type, name, image_urls, sort_order, published_at
  on public.list_node
  for each row execute function private.log_change();
create trigger log_change
  after insert or update or delete on public.list_item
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
      'size_template', 'list_node', 'list_item') then 'products'
    when entity = 'staff_member' then 'staff'
    when entity = 'subscription' then 'subscription'
    else 'shop'
  end
$$;

-- As before, and it also knows the names of what is in the lists.
create or replace function public.read_activity(
  shop_id uuid default null, actor_id uuid default null, type text default null,
  older_than timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_owner(read_activity.shop_id);

  return (
    with matching as not materialized (
      select l.created_at, l.shop_id, l.actor_id, l.entity, l.entity_id, l.action, l.before, l.after
      from public.activity_log l
      where (read_activity.shop_id is null or l.shop_id = read_activity.shop_id)
        and (read_activity.actor_id is null or l.actor_id = read_activity.actor_id)
        and (read_activity.type is null or private.activity_type(l.entity) = read_activity.type)
        and (read_activity.older_than is null or l.created_at < read_activity.older_than)
    ),
    newest as (
      select distinct m.created_at from matching m order by m.created_at desc limit 31
    ),
    page as (
      select n.created_at from newest n order by n.created_at desc limit 30
    ),
    changes as (
      select m.*, private.activity_type(m.entity) as type,
        case m.entity
          when 'order' then m.entity_id::text
          when 'order_item' then coalesce(m.after, m.before) ->> 'order_id'
        end as order_id
      from matching m join page p on p.created_at = m.created_at
    ),
    entries as (
      select c.created_at, c.shop_id, c.actor_id, c.type, c.order_id, jsonb_agg(
        jsonb_build_object(
          'entity', c.entity, 'id', c.entity_id, 'action', c.action, 'before', c.before, 'after', c.after
        ) order by c.entity, c.entity_id
      ) as changes
      from changes c
      group by c.created_at, c.shop_id, c.actor_id, c.type, c.order_id
    ),
    -- With the table each id points to. The app chooses the id of a new product, so that can be
    -- the id of a person, and the log must not say who it is.
    ids as (
      select distinct field.value::uuid as id, case
        when field.key in ('user_id', 'owner_user_id', 'confirmed_by') then 'profiles'
        when field.key = 'size_template_id' then 'size_template'
        when field.key = 'shop_category_id' then 'shop_category'
        when c.entity in ('list_node', 'list_item') then 'list_node'
        else 'catalog_node'
      end as entity
      from changes c
      cross join lateral (
        select * from jsonb_each_text(c.before) union all select * from jsonb_each_text(c.after)
      ) field
      where field.value is not null and c.type <> 'orders' and field.key in (
        'node_id', 'product_node_id', 'parent_id', 'size_template_id', 'shop_category_id',
        'user_id', 'owner_user_id', 'confirmed_by'
      )
    )
    select jsonb_build_object(
      'entries', coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'at', e.created_at,
            'shop', (select s.name from public.shop s where s.id = e.shop_id),
            'who', private.name_for_log(e.actor_id),
            'type', e.type,
            'order_id', e.order_id,
            'changes', e.changes
          ) order by e.created_at desc, e.type, e.order_id
        ) from entries e
      ), '[]'),
      'names', coalesce((
        select jsonb_object_agg(i.id, coalesce(
          case i.entity
            when 'profiles' then private.name_for_log(i.id)
            when 'size_template' then (select t.name from public.size_template t where t.id = i.id)
            when 'shop_category' then (select c.name from public.shop_category c where c.id = i.id)
            when 'list_node' then (select n.name from public.list_node n where n.id = i.id)
            else (select n.name from public.catalog_node n where n.id = i.id)
          end,
          -- It was deleted: by this shop, or by Ezyo for all shops.
          (select l.before ->> 'name' from public.activity_log l
           where l.entity = i.entity and l.entity_id = i.id and l.action = 'delete'
             and (read_activity.shop_id is null or l.shop_id is null or l.shop_id = read_activity.shop_id)
           limit 1)
        )) from ids i
      ), '{}'),
      'next', case when (select count(*) from newest) = 31 then (select min(p.created_at) from page p) end
    )
  );
end;
$$;

-- Rules R1 to R3, for shops and for lists ------------------------------------------------------

-- Why something may not go into this place, or no row when it may. already_holds is what else
-- is in there, and levels is how many levels of categories the item takes up.
create function private.why_not_inside(
  parent_type public.node_type, parent_depth integer, already_holds public.node_type,
  item_type public.node_type, levels integer
)
returns table (rule text, message text)
language plpgsql
immutable
set search_path = ''
as $$
begin
  if parent_type = 'product' then
    return query values ('R1', 'Products can''t contain items. Mark it as a category first.');
  elsif item_type = 'category' and already_holds = 'product' then
    return query values ('R2', 'This category holds products. Add a new sub-category elsewhere or move the products first.');
  elsif item_type = 'product' and already_holds = 'category' then
    return query values ('R2', 'This category holds sub-categories. Add the product inside one of them.');
  elsif parent_depth + levels > 5 then
    return query values ('R3', 'Maximum depth reached.');
  end if;
end;
$$;

create or replace function private.why_not_here(
  parent public.catalog_node, item_id uuid, item_type public.node_type, levels integer
)
returns table (rule text, message text)
language sql
stable
security definer
set search_path = ''
as $$
  select * from private.why_not_inside(
    parent.node_type, parent.depth,
    (
      select c.node_type from public.catalog_node c
      where c.shop_id = parent.shop_id and c.parent_id = parent.id and c.id is distinct from item_id
      limit 1
    ),
    item_type, levels
  );
$$;

create function private.why_not_in_list(
  parent public.list_node, item_id uuid, item_type public.node_type, levels integer
)
returns table (rule text, message text)
language sql
stable
security definer
set search_path = ''
as $$
  select * from private.why_not_inside(
    parent.node_type, parent.depth,
    (
      select c.node_type from public.list_node c
      where c.shop_category_id = parent.shop_category_id and c.parent_id = parent.id
        and c.id is distinct from item_id
      limit 1
    ),
    item_type, levels
  );
$$;

-- Checks and helpers for the lists ---------------------------------------------------------------

create function private.require_super_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;
end;
$$;

-- One change at a time per list, so two people cannot break a rule together.
create function private.lock_list(in_list uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  perform 1 from public.shop_category c where c.id = in_list for no key update;
  if not found then
    raise sqlstate 'PT404' using message = 'This shop category no longer exists.';
  end if;
end;
$$;

create function private.list_node_to_change(node_id uuid)
returns public.list_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.list_node;
begin
  perform private.require_super_admin();
  select * into node from public.list_node n where n.id = list_node_to_change.node_id;
  if found then
    perform private.lock_list(node.shop_category_id);
    -- Read it again, someone may have changed it while we waited.
    select * into node from public.list_node n where n.id = list_node_to_change.node_id;
  end if;
  if not found then
    raise sqlstate 'PT404' using message = 'This item no longer exists.';
  end if;
  return node;
end;
$$;

-- The item itself and everything below it.
create function private.list_subtree(top public.list_node)
returns setof public.list_node
language sql
stable
security definer
set search_path = ''
as $$
  with recursive down as (
    select n.* from public.list_node n where n.id = top.id
    union all
    select c.* from down d
    join public.list_node c on c.shop_category_id = d.shop_category_id and c.parent_id = d.id
  )
  select * from down;
$$;

create function private.list_category_levels(node public.list_node)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(s.depth) - node.depth + 1, 0)
  from private.list_subtree(node) s
  where s.node_type = 'category';
$$;

create function private.check_list_place(
  in_list uuid, parent_id uuid, item_id uuid, item_type public.node_type, levels integer
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parent public.list_node;
  problem record;
begin
  -- R4. The top level may hold categories and items side by side.
  if parent_id is null then
    return;
  end if;
  select * into parent from public.list_node n
  where n.id = check_list_place.parent_id and n.shop_category_id = in_list;
  if not found then
    raise sqlstate 'PT404' using message = 'This category no longer exists.';
  end if;
  select * into problem from private.why_not_in_list(parent, item_id, item_type, levels);
  if found then
    perform private.refuse(problem.rule, problem.message);
  end if;
end;
$$;

create function private.depth_in_list(parent_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select n.depth from public.list_node n where n.id = depth_in_list.parent_id), 0) + 1;
$$;

create function private.bottom_of_list(in_list uuid, parent_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(n.sort_order), 0) + 1 from public.list_node n
  where n.shop_category_id = in_list and n.parent_id is not distinct from bottom_of_list.parent_id;
$$;

create function private.add_list_node(
  new_id uuid, in_list uuid, parent_id uuid, type public.node_type, name text, image_urls text[]
)
returns public.list_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.list_node;
begin
  perform private.lock_list(in_list);

  -- The same tap sent twice: give back the item from the first one.
  select * into node from public.list_node n
  where n.id = new_id and n.shop_category_id = in_list and n.node_type = type;
  if found then
    return node;
  end if;

  perform private.check_list_place(
    in_list, parent_id, null, type, case type when 'category' then 1 else 0 end
  );
  insert into public.list_node
    (id, shop_category_id, parent_id, node_type, name, image_urls, depth, sort_order)
  values (
    new_id, in_list, parent_id, type, btrim(name), image_urls,
    private.depth_in_list(parent_id), private.bottom_of_list(in_list, parent_id)
  )
  returning * into node;
  return node;
end;
$$;

-- details: {"unit": "kg", "variant_mode": "weight", "min_qty": 0.5, "max_qty": 5, "step": 0.25},
-- {"unit": "pack", "variant_mode": "none", "mrp": 4500, "barcode": "8901234567890"} or
-- {"unit": "piece", "variant_mode": "size", "size_template_id": "…", "sizes": ["S", "M"]}.
-- Each can have a "brand". What does not belong to the way of selling is refused.
create function private.save_list_details(node public.list_node, details jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  item record;
  labels text[];
  other text;
begin
  select * into item from jsonb_to_record(details) as d (
    brand text, unit text, variant_mode public.variant_mode, mrp integer, barcode text,
    size_template_id uuid, sizes text[], min_qty numeric, max_qty numeric, step numeric
  );

  if item.variant_mode = 'size' then
    -- Only lists of Ezyo: a shop's own list means nothing to the others.
    select t."values" into labels from public.size_template t
    where t.id = item.size_template_id and t.owner_shop_id is null;
    if not found then
      raise sqlstate 'PT404' using message = 'This size list no longer exists.';
    end if;
    if coalesce(cardinality(item.sizes), 0) = 0 then
      perform private.refuse('sizes', 'Tick at least one size.');
    end if;
    if not item.sizes <@ labels then
      perform private.refuse('sizes', 'Pick the sizes from the list.');
    end if;
  end if;

  select n.name into other from public.list_item i
  join public.list_node n on n.id = i.node_id
  where i.shop_category_id = node.shop_category_id
    and i.barcode = nullif(btrim(item.barcode), '') and i.node_id <> node.id;
  if found then
    perform private.refuse('barcode', format('%s has this barcode already.', other));
  end if;

  insert into public.list_item (
    node_id, shop_category_id, brand, unit, variant_mode, mrp, barcode,
    size_template_id, sizes, min_qty, max_qty, step
  )
  values (
    node.id, node.shop_category_id, nullif(btrim(item.brand), ''), btrim(item.unit),
    coalesce(item.variant_mode, 'none'), item.mrp, nullif(btrim(item.barcode), ''),
    item.size_template_id,
    -- In the order of the size list, each once.
    case when item.variant_mode = 'size'
      then array(select l from unnest(labels) with ordinality as t (l, place)
        where l = any (item.sizes) order by place)
      else coalesce(item.sizes, '{}') end,
    item.min_qty, item.max_qty, item.step
  )
  on conflict (node_id) do update set
    brand = excluded.brand, unit = excluded.unit, variant_mode = excluded.variant_mode,
    mrp = excluded.mrp, barcode = excluded.barcode, size_template_id = excluded.size_template_id,
    sizes = excluded.sizes, min_qty = excluded.min_qty, max_qty = excluded.max_qty,
    step = excluded.step;
end;
$$;

-- These write without asking who is calling, so only the functions below may use them.
revoke all on function private.save_list_details from public;

-- For the Super Admin ------------------------------------------------------------------------------

create function public.add_list_category(
  shop_category_id uuid, parent_id uuid, name text, image_url text default null,
  new_id uuid default gen_random_uuid()
)
returns public.list_node
language sql
security definer
set search_path = ''
as $$
  select private.add_list_node(
    new_id, shop_category_id, parent_id, 'category', name, array_remove(array[image_url], null)
  );
$$;

-- A new item is a draft.
create function public.add_list_item(
  shop_category_id uuid, parent_id uuid, name text, details jsonb, image_urls text[] default '{}',
  new_id uuid default gen_random_uuid()
)
returns public.list_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.list_node := private.add_list_node(
    new_id, shop_category_id, parent_id, 'product', name, image_urls);
begin
  -- The same tap sent twice: the first one saved everything.
  if not exists (select 1 from public.list_item i where i.node_id = node.id) then
    perform private.save_list_details(node, details);
  end if;
  return node;
end;
$$;

-- Without photos or details, those stay as they are. A category has no details.
create function public.edit_list_node(
  node_id uuid, name text, image_urls text[] default null, details jsonb default null
)
returns public.list_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.list_node := private.list_node_to_change(node_id);
begin
  update public.list_node n set
    name = btrim(edit_list_node.name),
    image_urls = coalesce(edit_list_node.image_urls, n.image_urls)
  where n.id = node.id
  returning * into node;
  if details is not null then
    if node.node_type = 'category' then
      raise invalid_parameter_value using message = 'A category is not sold.';
    end if;
    perform private.save_list_details(node, details);
  end if;
  return node;
end;
$$;

-- One item, or every item in a category. An item that was published already keeps its time.
-- It returns how many items changed.
create function public.publish_list(node_id uuid, published boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.list_node := private.list_node_to_change(node_id);
  changed integer;
begin
  update public.list_node n set published_at = case when published then now() end
  where n.id in (select s.id from private.list_subtree(node) s where s.node_type = 'product')
    and (n.published_at is not null) <> published;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- R9. Where this item may go: path is the names from the top, empty for the top level.
create function public.list_move_targets(node_id uuid)
returns table (id uuid, path text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  node public.list_node;
  levels integer;
begin
  perform private.require_super_admin();
  select * into node from public.list_node n where n.id = list_move_targets.node_id;
  if not found then
    raise sqlstate 'PT404' using message = 'This item no longer exists.';
  end if;
  levels := private.list_category_levels(node);

  if node.parent_id is not null then
    return query values (null::uuid, '{}'::text[]);
  end if;
  return query
    -- Every category except the item itself and what is inside it.
    with recursive tree as (
      select n as category, array[n.name] as names, array[n.sort_order] as position
      from public.list_node n
      where n.shop_category_id = node.shop_category_id and n.parent_id is null
        and n.node_type = 'category' and n.id <> node.id
      union all
      select c, t.names || c.name, t.position || c.sort_order
      from tree t
      join public.list_node c
        on c.shop_category_id = node.shop_category_id and c.parent_id = (t.category).id
      where c.node_type = 'category' and c.id <> node.id
    )
    select (t.category).id, t.names from tree t
    where (t.category).id is distinct from node.parent_id
      and not exists (select 1 from private.why_not_in_list(t.category, node.id, node.node_type, levels))
    order by t.position, t.names;
end;
$$;

-- new_parent_id is null for the top level. The item goes to the bottom of its new level.
create function public.move_list_node(node_id uuid, new_parent_id uuid)
returns public.list_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.list_node := private.list_node_to_change(node_id);
  deeper integer := private.depth_in_list(new_parent_id) - node.depth;
begin
  if new_parent_id is not distinct from node.parent_id then
    return node;
  end if;
  if exists (select 1 from private.list_subtree(node) s where s.id = new_parent_id) then
    perform private.refuse('R9', 'A category can''t be moved into itself.');
  end if;
  perform private.check_list_place(
    node.shop_category_id, new_parent_id, node.id, node.node_type, private.list_category_levels(node)
  );

  update public.list_node n set depth = n.depth + deeper
  where n.id in (select s.id from private.list_subtree(node) s) and n.id <> node.id;
  update public.list_node n set
    parent_id = new_parent_id,
    depth = n.depth + deeper,
    sort_order = private.bottom_of_list(node.shop_category_id, new_parent_id)
  where n.id = node.id
  returning * into node;
  return node;
end;
$$;

-- node_ids is the level from top to bottom, and parent_id is null for the top level. Items that
-- were added meanwhile go below it.
create function public.reorder_list_level(shop_category_id uuid, parent_id uuid, node_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_list(shop_category_id);

  update public.list_node n set sort_order = level.place
  from (
    select c.id, row_number() over (
      order by array_position(node_ids, c.id), c.sort_order, c.id
    ) as place
    from public.list_node c
    where c.shop_category_id = reorder_list_level.shop_category_id
      and c.parent_id is not distinct from reorder_list_level.parent_id
  ) level
  where n.id = level.id and n.sort_order <> level.place;
end;
$$;

-- R7. Deleting something that is already gone is not an error.
create function public.delete_list_node(node_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.list_node;
begin
  perform private.require_super_admin();
  if not exists (select 1 from public.list_node n where n.id = delete_list_node.node_id) then
    return;
  end if;
  node := private.list_node_to_change(node_id);
  if exists (
    select 1 from public.list_node c
    where c.shop_category_id = node.shop_category_id and c.parent_id = node.id
  ) then
    perform private.refuse('R7', 'Move or remove its items first.');
  end if;

  delete from public.list_item i where i.node_id = node.id;
  delete from public.list_node n where n.id = node.id;
end;
$$;

-- The categories of a list with how many items are inside, at any depth. The next two read as
-- the person who calls them, so only a Super Admin gets rows.
create function public.list_categories(shop_category_id uuid)
returns table (
  id uuid, parent_id uuid, name text, image_urls text[], depth smallint,
  child_kind public.child_kind, items integer, published integer
)
language sql
stable
set search_path = ''
as $$
  with recursive up as (
    select n.parent_id as category, n.published_at from public.list_node n
    where n.shop_category_id = list_categories.shop_category_id
      and n.node_type = 'product' and n.parent_id is not null
    union all
    select c.parent_id, u.published_at from up u
    join public.list_node c on c.id = u.category
    where c.parent_id is not null
  ),
  counts as (
    select u.category, count(*)::integer as items, count(u.published_at)::integer as published
    from up u group by u.category
  )
  select
    n.id, n.parent_id, n.name, n.image_urls, n.depth,
    case (
      select c.node_type from public.list_node c
      where c.shop_category_id = n.shop_category_id and c.parent_id = n.id limit 1
    )
      when 'category' then 'categories'::public.child_kind
      when 'product' then 'products'::public.child_kind
      else 'empty'::public.child_kind
    end,
    coalesce(k.items, 0), coalesce(k.published, 0)
  from public.list_node n
  left join counts k on k.category = n.id
  where n.shop_category_id = list_categories.shop_category_id and n.node_type = 'category'
  order by n.depth, n.sort_order;
$$;

-- How many items the list of each kind of shop has. Kinds without a list are not in it.
create function public.list_sizes()
returns table (shop_category_id uuid, items integer, published integer)
language sql
stable
set search_path = ''
as $$
  select n.shop_category_id, count(*)::integer, count(n.published_at)::integer
  from public.list_node n where n.node_type = 'product'
  group by n.shop_category_id;
$$;

revoke all on function
  public.add_list_category, public.add_list_item, public.edit_list_node, public.publish_list,
  public.list_move_targets, public.move_list_node, public.reorder_list_level,
  public.delete_list_node, public.list_categories, public.list_sizes
from public, anon;
grant execute on function
  public.add_list_category, public.add_list_item, public.edit_list_node, public.publish_list,
  public.list_move_targets, public.move_list_node, public.reorder_list_level,
  public.delete_list_node, public.list_categories, public.list_sizes
to authenticated, service_role;

-- Size lists ------------------------------------------------------------------------------------------

-- A product or an item with a size that is not on its list could not be saved any more.
create function private.keep_used_sizes()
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
  ) u
  where u.label = any (gone);
  if used is not null then
    perform private.refuse('sizes',
      format('Products still use %s, so that has to stay in the list.', used));
  end if;
  return new;
end;
$$;
create trigger keep_used_sizes
  before update of "values" on public.size_template
  for each row execute function private.keep_used_sizes();
