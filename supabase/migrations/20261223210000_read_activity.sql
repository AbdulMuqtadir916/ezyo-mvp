-- Issue #27: the activity log on a screen. An owner reads the log of their shop, the Super
-- Admin of every shop, and everyone else gets a 403.

-- The Super Admin reads the newest of all shops together.
create index activity_log_time_idx on public.activity_log (created_at desc);
-- For the name of something that is gone.
create index activity_log_deleted_idx on public.activity_log (entity_id) where action = 'delete';

-- No shop means every shop, and that is only for the Super Admin.
create function private.require_owner(in_shop uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin()
    and not exists (select 1 from private.my_shops() mine where mine = in_shop) then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;
end;
$$;

create function private.activity_type(entity text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when entity in ('order', 'order_item') then 'orders'
    when entity in ('catalog_node', 'product_details', 'size_variant', 'weight_config', 'size_template')
      then 'products'
    when entity = 'staff_member' then 'staff'
    when entity = 'subscription' then 'subscription'
    else 'shop'
  end
$$;

-- An owner can't read the profile of someone who left the shop, but the log should still say
-- who it was. The phone number stays with the people they can read.
create function private.name_for_log(person uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when private.is_super_admin() then coalesce(nullif(btrim(p.name), ''), p.phone)
    when p.is_super_admin then 'Ezyo'
    else coalesce(
      nullif(btrim(p.name), ''),
      case when p.id = private.me() or p.id in (select private.people_i_deal_with()) then p.phone end,
      'Someone'
    )
  end
  from public.profiles p where p.id = person
$$;

-- The newest 30 saves, or the 30 before older_than. Everything that was saved together has
-- the same time, so an entry is all rows of one save and one type. The job that cancels late
-- orders handles several at once: each order gets its own entry.
--
-- next is what to send as older_than for the entries after these. names has the names for the
-- ids in the rows, except in those of orders.
create function public.read_activity(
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

-- Whose changes the log can be narrowed down to. A customer who only ordered is not in it.
create function public.activity_people(shop_id uuid default null)
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_owner(activity_people.shop_id);

  return query
    select p.id, private.name_for_log(p.id) as name
    from public.profiles p
    where p.id in (
      select l.actor_id from public.activity_log l
      where (activity_people.shop_id is null or l.shop_id = activity_people.shop_id)
        and l.entity <> 'order_item'
        and (l.entity <> 'order' or coalesce(l.after, l.before) ->> 'customer_id' <> l.actor_id::text)
    )
    order by name;
end;
$$;

revoke all on function public.read_activity, public.activity_people from public, anon;
grant execute on function public.read_activity, public.activity_people to authenticated, service_role;
