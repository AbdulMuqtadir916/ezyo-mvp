-- Issue #108, part 1: details of an item that a Super Admin adds without a developer.
-- The design is in docs/11-item-fields.md. Their values come in part 2, and with them the
-- check for mandatory ones.

create type public.item_field_type as enum ('text', 'number', 'choice', 'yes_no', 'date');

create table public.item_field (
  id uuid primary key default gen_random_uuid(),
  -- Only for the fields that Ezyo itself needs, so renaming them is safe.
  code text unique check (code in ('gst_rate', 'hsn_code')),
  name text not null check (btrim(name) = name and name <> '' and length(name) <= 40),
  help_text text check (btrim(help_text) <> '' and length(help_text) <= 200),
  field_type public.item_field_type not null,
  choices text[] not null default '{}'
    check (array_position(choices, null) is null and '' <> all (choices)),
  -- The ones of choices that an item cannot newly get. Items that have one keep it.
  retired_choices text[] not null default '{}' check (retired_choices <@ choices),
  for_all_shops boolean not null default true,
  show_to_customers boolean not null default false,
  sort_order integer not null default 0,
  archived_at timestamptz,
  -- A list needs something to pick, and nothing else has choices.
  constraint item_field_picks_check check (
    case when field_type = 'choice' then not choices <@ retired_choices else choices = '{}' end
  ),
  -- Later GST billing counts on these.
  constraint item_field_standard_check
    check (code is null or (for_all_shops and archived_at is null))
);

-- The kinds of shops a field is for, when it is not for all. A kind that is in here cannot be
-- deleted.
create table public.item_field_category (
  field_id uuid not null references public.item_field (id) on delete cascade,
  shop_category_id uuid not null references public.shop_category (id) on delete restrict,
  primary key (field_id, shop_category_id)
);
create index item_field_category_shop_category_idx
  on public.item_field_category (shop_category_id);

-- Who may read them: customers get theirs in part 2 ----------------------------------------------

alter table public.item_field enable row level security;
alter table public.item_field_category enable row level security;
revoke all on public.item_field, public.item_field_category from anon, authenticated;
grant select on public.item_field, public.item_field_category to authenticated;

create policy "Super Admin and people who work on a catalogue read all fields"
  on public.item_field for select to authenticated
  using (
    (select private.is_super_admin())
    or exists (select private.shops_where_i_can('catalogue.edit'))
    or exists (select private.shops_where_i_can('stock.edit'))
  );
-- The rule above decides which fields this finds.
create policy "The kinds of shops of the fields that I can read"
  on public.item_field_category for select to authenticated
  using (exists (select 1 from public.item_field f where f.id = field_id));

-- The activity log -------------------------------------------------------------------------------

-- As before, and item_field_category has no id of its own.
create or replace function private.log_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed jsonb := to_jsonb(coalesce(new, old));
  in_shop uuid;
begin
  if tg_op = 'UPDATE' and new is not distinct from old then
    return null;
  end if;

  in_shop := case tg_table_name
    -- A deleted shop cannot be pointed at any more. Its row is in "before".
    when 'shop' then case when tg_op <> 'DELETE' then changed ->> 'id' end
    when 'size_template' then changed ->> 'owner_shop_id'
    when 'product_details' then
      (select n.shop_id from public.catalog_node n where n.id = (changed ->> 'node_id')::uuid)::text
    when 'size_variant' then
      (select n.shop_id from public.catalog_node n where n.id = (changed ->> 'product_node_id')::uuid)::text
    when 'weight_config' then
      (select n.shop_id from public.catalog_node n where n.id = (changed ->> 'product_node_id')::uuid)::text
    when 'order_item' then
      (select o.shop_id from public."order" o where o.id = (changed ->> 'order_id')::uuid)::text
    else changed ->> 'shop_id'
  end;

  insert into public.activity_log (shop_id, actor_id, entity, entity_id, action, before, after)
  values (
    in_shop,
    private.me(),
    tg_table_name,
    coalesce(
      changed ->> 'id', changed ->> 'node_id', changed ->> 'product_node_id', changed ->> 'shop_id',
      changed ->> 'field_id'
    )::uuid,
    lower(tg_op),
    -- Without the customer's address: the order keeps it, and a log entry can't be changed.
    to_jsonb(old) - 'delivery_address_snapshot',
    to_jsonb(new) - 'delivery_address_snapshot'
  );
  return null;
end;
$$;

create trigger log_change
  after insert or update or delete on public.item_field
  for each row execute function private.log_change();
create trigger log_change
  after insert or update or delete on public.item_field_category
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
      'size_template', 'list_node', 'list_item', 'waiting_item',
      'item_field', 'item_field_category') then 'products'
    when entity = 'staff_member' then 'staff'
    when entity = 'subscription' then 'subscription'
    else 'shop'
  end
$$;

-- As before, and it also knows the names of fields.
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
        when field.key = 'field_id' then 'item_field'
        when c.entity in ('list_node', 'list_item') then 'list_node'
        else 'catalog_node'
      end as entity
      from changes c
      cross join lateral (
        select * from jsonb_each_text(c.before) union all select * from jsonb_each_text(c.after)
      ) field
      where field.value is not null and c.type <> 'orders' and field.key in (
        'node_id', 'product_node_id', 'parent_id', 'size_template_id', 'shop_category_id',
        'user_id', 'owner_user_id', 'confirmed_by', 'field_id'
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
            when 'item_field' then (select f.name from public.item_field f where f.id = i.id)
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

-- For the Super Admin ----------------------------------------------------------------------------

-- One change at a time, so two people cannot make two fields with one name together.
create function private.lock_item_fields()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_super_admin();
  lock table public.item_field in share row exclusive mode;
end;
$$;

create function private.item_field_to_change(field_id uuid)
returns public.item_field
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_field public.item_field;
begin
  perform private.lock_item_fields();
  select * into found_field from public.item_field f where f.id = item_field_to_change.field_id;
  if not found then
    raise sqlstate 'PT404' using message = 'This field no longer exists.';
  end if;
  return found_field;
end;
$$;

-- Two active fields with one name may not be in the same form.
create function private.check_item_field_name(field_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.item_field f
    join public.item_field o on o.id <> f.id and lower(o.name) = lower(f.name)
    where f.id = check_item_field_name.field_id
      and f.archived_at is null and o.archived_at is null
      and (f.for_all_shops or o.for_all_shops or exists (
        select 1
        from public.item_field_category a
        join public.item_field_category b on b.shop_category_id = a.shop_category_id
        where a.field_id = f.id and b.field_id = o.id
      ))
  ) then
    perform private.refuse('name', 'There is a field with this name already.');
  end if;
end;
$$;

-- field has all that the form has: name, help_text, field_type, choices, retired_choices,
-- for_all_shops, shop_category_ids and show_to_customers. The type of a saved field stays.
create function public.edit_item_field(field_id uuid, field jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old public.item_field := private.item_field_to_change(field_id);
  new_name text := btrim(coalesce(field ->> 'name', ''));
  new_choices text[] := array(
    select btrim(c.value) from jsonb_array_elements_text(
      case when old.field_type = 'choice' then coalesce(field -> 'choices', '[]') else '[]' end
    ) with ordinality c (value, place) order by c.place
  );
  new_retired text[] := array(
    select c from unnest(new_choices) c where coalesce(field -> 'retired_choices', '[]') ? c
  );
  is_for_all boolean := old.code is not null or coalesce((field ->> 'for_all_shops')::boolean, true);
  kinds uuid[] := array(
    select value::uuid from jsonb_array_elements_text(
      case when is_for_all then '[]' else coalesce(field -> 'shop_category_ids', '[]') end
    )
  );
begin
  if new_name = '' then
    perform private.refuse('name', 'Enter a name.');
  elsif length(new_name) > 40 then
    perform private.refuse('name', 'Use 40 characters or less for the name.');
  elsif field ->> 'field_type' <> old.field_type::text then
    perform private.refuse('type', 'The type of a field cannot be changed. Add a new field.');
  elsif old.field_type = 'choice' then
    if '' = any (new_choices) then
      perform private.refuse('choices', 'A choice cannot be empty.');
    elsif (select count(distinct lower(c)) from unnest(new_choices) c) < cardinality(new_choices) then
      perform private.refuse('choices', 'Two choices are the same.');
    elsif old.code = 'gst_rate' and exists (
      select 1 from unnest(new_choices) c where c !~ '^[0-9]{1,2}(\.[0-9]{1,2})?%$'
    ) then
      perform private.refuse('choices', 'Write each GST rate as a number and %, such as 18%.');
    elsif new_choices <@ new_retired then
      perform private.refuse('choices', 'Keep at least one choice that is offered.');
    end if;
  end if;
  if not is_for_all and kinds = '{}' then
    perform private.refuse('categories', 'Choose at least one kind of shop.');
  end if;

  update public.item_field f set
    name = new_name, help_text = nullif(btrim(field ->> 'help_text'), ''),
    choices = new_choices, retired_choices = new_retired, for_all_shops = is_for_all,
    show_to_customers = coalesce((field ->> 'show_to_customers')::boolean, false)
  where f.id = old.id;

  delete from public.item_field_category c
  where c.field_id = old.id and c.shop_category_id <> all (kinds);
  insert into public.item_field_category (field_id, shop_category_id)
  select old.id, k from unnest(kinds) k
  on conflict do nothing;

  perform private.check_item_field_name(old.id);
end;
$$;

create function public.add_item_field(field jsonb, new_id uuid default gen_random_uuid())
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_type public.item_field_type := field ->> 'field_type';
begin
  perform private.lock_item_fields();
  -- It is there already when the first answer got lost. Then this saves what the form has now.
  insert into public.item_field (id, name, field_type, choices, sort_order)
  values (
    new_id, '…', new_type,
    -- The right ones follow below. Until then the table wants one for a list.
    case when new_type = 'choice' then '{…}'::text[] else '{}' end,
    (select coalesce(max(f.sort_order), 0) + 1 from public.item_field f)
  )
  on conflict (id) do nothing;
  perform public.edit_item_field(new_id, field);
end;
$$;

-- field_ids go from first to last. Fields that are not in it come after them.
create function public.reorder_item_fields(field_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_item_fields();
  update public.item_field f set sort_order = l.place
  from (
    select s.id, row_number() over (
      order by array_position(field_ids, s.id), s.sort_order, s.name
    ) as place
    from public.item_field s
  ) l
  where f.id = l.id and f.sort_order <> l.place;
end;
$$;

-- An archived field is in no form. Its values stay, and come back with it.
create function public.archive_item_field(field_id uuid, archived boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  field public.item_field := private.item_field_to_change(field_id);
begin
  if archived and field.code is not null then
    perform private.refuse('standard', 'Ezyo needs this field, so it cannot be archived.');
  end if;
  update public.item_field f
  set archived_at = case when archived then coalesce(f.archived_at, now()) end
  where f.id = field.id and (f.archived_at is not null) <> archived;
  perform private.check_item_field_name(field.id);
end;
$$;

create function public.delete_item_field(field_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_item_fields();
  if exists (
    select 1 from public.item_field f where f.id = delete_item_field.field_id and f.code is not null
  ) then
    perform private.refuse('standard', 'Ezyo needs this field, so it cannot be deleted.');
  end if;
  delete from public.item_field f where f.id = delete_item_field.field_id;
end;
$$;

revoke all on function
  private.lock_item_fields, private.item_field_to_change, private.check_item_field_name,
  public.add_item_field, public.edit_item_field, public.reorder_item_fields,
  public.archive_item_field, public.delete_item_field
  from public, anon, authenticated;
grant execute on function
  public.add_item_field, public.edit_item_field, public.reorder_item_fields,
  public.archive_item_field, public.delete_item_field
  to authenticated, service_role;

-- The fields that Ezyo needs itself. An accountant still has to confirm the rates.
insert into public.item_field (code, name, help_text, field_type, choices, sort_order) values
  ('gst_rate', 'GST rate', null, 'choice', '{0%,5%,18%,40%}', 1),
  ('hsn_code', 'HSN code', 'It has 4, 6 or 8 digits.', 'text', '{}', 2);
