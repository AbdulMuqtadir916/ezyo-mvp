-- Issue #10: the catalogue tree, with rules R1 to R9 from the developer spec.
--
-- The app calls the functions in "public" as the logged-in user. Each one checks the
-- permission, takes the shop's catalogue lock, checks the rules, and only then writes.
--
-- Answers: 403 no permission, 404 the item is gone, 422 a rule says no. A 422 has the
-- text to show the seller in "message" and the rule, such as R2, in "details".

-- Checks ----------------------------------------------------------------------

create function private.refuse(rule text, message text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  raise sqlstate 'PT422' using message = refuse.message, detail = refuse.rule;
end;
$$;

create function private.require_permission(in_shop uuid, permission public.shop_permission)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from private.shops_where_i_can(permission) mine where mine = in_shop) then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;
end;
$$;

create function private.editable_node(node_id uuid)
returns public.catalog_node
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  node public.catalog_node;
begin
  select * into node from public.catalog_node n where n.id = editable_node.node_id;
  if not found then
    raise sqlstate 'PT404' using message = 'This item no longer exists.';
  end if;
  perform private.require_permission(node.shop_id, 'catalogue.edit');
  return node;
end;
$$;

-- One change at a time per shop. Otherwise two people adding to the same empty category
-- could leave it holding a product and a sub-category. Check the permission before this,
-- so that nobody else can take the lock. It is checked again here, because the owner may
-- have taken it away while we waited.
create function private.lock_catalogue(in_shop uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.shop s where s.id = in_shop for no key update;
  perform private.require_permission(in_shop, 'catalogue.edit');
end;
$$;

create function private.node_to_change(node_id uuid)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.editable_node(node_id);
begin
  perform private.lock_catalogue(node.shop_id);
  -- Read it again, someone may have changed it while we waited. "for update" also makes
  -- a new order for this product wait until we are done, and the other way round.
  select * into node from public.catalog_node n where n.id = node_to_change.node_id for update;
  if not found then
    raise sqlstate 'PT404' using message = 'This item no longer exists.';
  end if;
  return node;
end;
$$;

create function private.has_open_orders(product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.order_item i
    join public."order" o on o.id = i.order_id
    where i.node_id = product_id
      and not i.removed_by_seller
      and o.status not in ('delivered', 'rejected', 'cancelled')
  );
$$;

-- The item itself and everything below it.
create function private.subtree(top public.catalog_node)
returns setof public.catalog_node
language sql
stable
security definer
set search_path = ''
as $$
  with recursive down as (
    select n.* from public.catalog_node n where n.id = top.id
    union all
    select c.* from down d
    join public.catalog_node c on c.shop_id = d.shop_id and c.parent_id = d.id
  )
  select * from down;
$$;

-- How many levels of categories an item takes up: 0 for a product, 1 for a category
-- without sub-categories, more for a taller one.
create function private.category_levels(node public.catalog_node)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(s.depth) - node.depth + 1, 0)
  from private.subtree(node) s
  where s.node_type = 'category';
$$;

-- Why an item may not go in here, or no row when it may. Adding, converting, moving and
-- the list of move targets all ask this one function, so they cannot disagree.
create function private.why_not_here(
  parent public.catalog_node, item_id uuid, item_type public.node_type, levels integer
)
returns table (rule text, message text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  already_holds public.node_type := (
    select c.node_type from public.catalog_node c
    where c.shop_id = parent.shop_id and c.parent_id = parent.id and c.id is distinct from item_id
    limit 1
  );
begin
  if parent.node_type = 'product' then
    return query values ('R1', 'Products can''t contain items. Mark it as a category first.');
  elsif item_type = 'category' and already_holds = 'product' then
    return query values ('R2', 'This category holds products. Add a new sub-category elsewhere or move the products first.');
  elsif item_type = 'product' and already_holds = 'category' then
    return query values ('R2', 'This category holds sub-categories. Add the product inside one of them.');
  elsif parent.depth + levels > 5 then
    return query values ('R3', 'Maximum depth reached.');
  end if;
end;
$$;

create function private.check_place(
  in_shop uuid, parent_id uuid, item_id uuid, item_type public.node_type, levels integer
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parent public.catalog_node;
  problem record;
begin
  -- R4. The top level may hold categories and products side by side.
  if parent_id is null then
    return;
  end if;
  select * into parent from public.catalog_node n
  where n.id = check_place.parent_id and n.shop_id = in_shop;
  if not found then
    raise sqlstate 'PT404' using message = 'This item no longer exists.';
  end if;
  select * into problem from private.why_not_here(parent, item_id, item_type, levels);
  if found then
    perform private.refuse(problem.rule, problem.message);
  end if;
end;
$$;

create function private.depth_inside(parent_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select n.depth from public.catalog_node n where n.id = depth_inside.parent_id), 0) + 1;
$$;

create function private.bottom_of(in_shop uuid, parent_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(n.sort_order), 0) + 1 from public.catalog_node n
  where n.shop_id = in_shop and n.parent_id is not distinct from bottom_of.parent_id;
$$;

-- Adding ----------------------------------------------------------------------

create function private.add_node(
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

  perform private.check_place(
    in_shop, parent_id, null, type, case type when 'category' then 1 else 0 end
  );
  insert into public.catalog_node (id, shop_id, parent_id, node_type, name, image_urls, depth, sort_order)
  values (
    new_id, in_shop, parent_id, type, btrim(name), image_urls,
    private.depth_inside(parent_id), private.bottom_of(in_shop, parent_id)
  )
  returning * into node;
  return node;
end;
$$;

create function public.add_category(
  shop_id uuid, parent_id uuid, name text, image_url text default null,
  new_id uuid default gen_random_uuid()
)
returns public.catalog_node
language sql
security definer
set search_path = ''
as $$
  select private.add_node(
    new_id, shop_id, parent_id, 'category', name, array_remove(array[image_url], null)
  );
$$;

-- Sizes and weight prices come with the Add item screen (issue #11).
create function public.add_product(
  shop_id uuid, parent_id uuid, name text, unit text, selling_price integer,
  mrp integer default null, brand text default null, image_urls text[] default '{}',
  in_stock boolean default true, new_id uuid default gen_random_uuid()
)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.add_node(new_id, shop_id, parent_id, 'product', name, image_urls);
begin
  insert into public.product_details (node_id, brand, unit, mrp, selling_price, in_stock)
  values (node.id, nullif(btrim(brand), ''), btrim(unit), mrp, selling_price, in_stock)
  on conflict do nothing;
  return node;
end;
$$;

-- Converting -------------------------------------------------------------------

-- R5. Drops the price, sizes and weights, and keeps the first photo only, because a
-- category has one. The app asks the seller to confirm before it calls this.
create function public.convert_to_category(node_id uuid)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.node_to_change(node_id);
begin
  if node.node_type = 'category' then
    return node;
  end if;
  if private.has_open_orders(node.id) then
    perform private.refuse('R5', 'This product has open orders.');
  end if;
  perform private.check_place(node.shop_id, node.parent_id, node.id, 'category', 1);

  delete from public.product_details d where d.node_id = node.id;
  update public.catalog_node n set node_type = 'category', image_urls = n.image_urls[1:1]
  where n.id = node.id
  returning * into node;
  return node;
end;
$$;

-- R6
create function public.convert_to_product(
  node_id uuid, unit text, selling_price integer, mrp integer default null,
  brand text default null, in_stock boolean default true
)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.node_to_change(node_id);
begin
  if node.node_type = 'product' then
    return node;
  end if;
  if public.child_kind(node) <> 'empty' then
    perform private.refuse('R6', 'Empty this category first.');
  end if;
  perform private.check_place(node.shop_id, node.parent_id, node.id, 'product', 0);

  update public.catalog_node n set node_type = 'product'
  where n.id = node.id
  returning * into node;
  insert into public.product_details (node_id, brand, unit, mrp, selling_price, in_stock)
  values (node.id, nullif(btrim(brand), ''), btrim(unit), mrp, selling_price, in_stock);
  return node;
end;
$$;

-- Hiding ----------------------------------------------------------------------

-- R8. Only this item's own flag changes, so unhiding brings back what was there before.
create function public.set_hidden(node_id uuid, hidden boolean)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.node_to_change(node_id);
begin
  update public.catalog_node n set is_hidden = hidden
  where n.id = node.id
  returning * into node;
  return node;
end;
$$;

-- The API returns this like a column. Customers never receive hidden items anyway. Shop
-- staff do, so customer pages filter on it: staff who shop see what customers see.
create function public.is_visible(node public.catalog_node)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.is_node_visible(node.id);
$$;

-- Moving ----------------------------------------------------------------------

-- R9. Where this item may go: path is the names from the top, empty for the top level.
create function public.move_targets(node_id uuid)
returns table (id uuid, path text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.editable_node(node_id);
  levels integer := private.category_levels(node);
begin
  if node.parent_id is not null then
    return query values (null::uuid, '{}'::text[]);
  end if;
  return query
    -- Every category except the item itself and what is inside it.
    with recursive tree as (
      select n as category, array[n.name] as names, array[n.sort_order] as position
      from public.catalog_node n
      where n.shop_id = node.shop_id and n.parent_id is null
        and n.node_type = 'category' and n.id <> node.id
      union all
      select c, t.names || c.name, t.position || c.sort_order
      from tree t
      join public.catalog_node c on c.shop_id = node.shop_id and c.parent_id = (t.category).id
      where c.node_type = 'category' and c.id <> node.id
    )
    select (t.category).id, t.names from tree t
    where (t.category).id is distinct from node.parent_id
      and not exists (select 1 from private.why_not_here(t.category, node.id, node.node_type, levels))
    order by t.position, t.names;
end;
$$;

-- new_parent_id is null for the top level. The item goes to the bottom of its new level.
create function public.move_node(node_id uuid, new_parent_id uuid)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.node_to_change(node_id);
  deeper integer := private.depth_inside(new_parent_id) - node.depth;
begin
  if new_parent_id is not distinct from node.parent_id then
    return node;
  end if;
  if exists (select 1 from private.subtree(node) s where s.id = new_parent_id) then
    perform private.refuse('R9', 'A category can''t be moved into itself.');
  end if;
  perform private.check_place(
    node.shop_id, new_parent_id, node.id, node.node_type, private.category_levels(node)
  );

  update public.catalog_node n set depth = n.depth + deeper
  where n.id in (select s.id from private.subtree(node) s) and n.id <> node.id;
  update public.catalog_node n set
    parent_id = new_parent_id,
    depth = n.depth + deeper,
    sort_order = private.bottom_of(node.shop_id, new_parent_id)
  where n.id = node.id
  returning * into node;
  return node;
end;
$$;

-- Deleting ---------------------------------------------------------------------

-- R7, and a product stays while an order for it is open. Finished orders keep their copy
-- of the name and price. Deleting something that is already gone is not an error.
create function public.delete_node(node_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node;
begin
  if not exists (select 1 from public.catalog_node n where n.id = delete_node.node_id) then
    return;
  end if;
  node := private.node_to_change(node_id);
  if public.child_kind(node) <> 'empty' then
    perform private.refuse('R7', 'Move or delete its items, or hide the category.');
  end if;
  if private.has_open_orders(node.id) then
    perform private.refuse('R5', 'This product has open orders.');
  end if;

  delete from public.product_details d where d.node_id = node.id;
  delete from public.catalog_node n where n.id = node.id;
end;
$$;

revoke all on function
  public.add_category, public.add_product, public.convert_to_category, public.convert_to_product,
  public.set_hidden, public.is_visible, public.move_targets, public.move_node, public.delete_node
from public, anon;
grant execute on function
  public.add_category, public.add_product, public.convert_to_category, public.convert_to_product,
  public.set_hidden, public.is_visible, public.move_targets, public.move_node, public.delete_node
to authenticated, service_role;
