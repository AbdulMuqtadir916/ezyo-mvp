-- Issue #15: editing items, switching stock and changing the order of a level.
--
-- An edit sends the whole form. Stock is not part of it: it has its own function and its
-- own permission, so a form that was open for a while cannot undo a stock change.

-- What counts as an open order, now also for one size of a product.
drop function private.has_open_orders(uuid);
create function private.has_open_orders(product_id uuid, size_id uuid default null)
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
      and (size_id is null or i.size_variant_id = size_id)
      and not i.removed_by_seller
      and o.status not in ('delivered', 'rejected', 'cancelled')
  );
$$;

-- Saves how a product is sold: one price, sizes or weight. Used for a new product and for
-- an edit, where in_stock only counts for a category that becomes a product. A size keeps
-- its row as long as its label stays, so its stock and its open orders are not lost.
drop function private.add_sizes;
create function private.save_details(
  product public.catalog_node, brand text, unit text, selling_price integer, mrp integer,
  in_stock boolean, size_template_id uuid, sizes jsonb, weight jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_mode public.variant_mode :=
    (case when sizes is not null then 'size' when weight is not null then 'weight' else 'none' end)
      ::public.variant_mode;
  picked text[] := array(select s ->> 'label' from jsonb_array_elements(sizes) s);
  labels text[];
  ordered_size text;
  stock_now boolean;
begin
  if sizes is not null and weight is not null then
    raise invalid_parameter_value using message = 'A product has sizes or a weight, not both.';
  end if;
  if private.has_open_orders(product.id) and exists (
    select 1 from public.product_details d
    where d.node_id = product.id and d.variant_mode <> new_mode
  ) then
    perform private.refuse('R5',
      'This product has open orders, so it can''t switch between one price, sizes and weight yet.');
  end if;

  if new_mode = 'size' then
    -- An Ezyo list, or one this shop made.
    select t."values" into labels from public.size_template t
    where t.id = save_details.size_template_id
      and (t.owner_shop_id is null or t.owner_shop_id = product.shop_id);
    if not found then
      raise sqlstate 'PT404' using message = 'This size list no longer exists.';
    end if;
    if cardinality(picked) = 0 then
      perform private.refuse('sizes', 'Tick at least one size.');
    end if;
    -- A missing label is not in the list either.
    if not picked <@ labels then
      perform private.refuse('sizes', 'Pick the sizes from the list.');
    end if;
    if not private.are_photos_of(product.shop_id, array(
      select s ->> 'image_url' from jsonb_array_elements(sizes) s where s ->> 'image_url' is not null
    )) then
      raise check_violation using message = 'A photo has to be in the folder of its shop.';
    end if;
    select v.label into ordered_size from public.size_variant v
    where v.product_node_id = product.id and v.label <> all (picked)
      and private.has_open_orders(product.id, v.id)
    order by v.sort_order limit 1;
    if found then
      perform private.refuse('R5', format(
        'Size %s has open orders, so it can''t be removed yet. Mark it out of stock instead.', ordered_size));
    end if;
  end if;

  insert into public.product_details as d
    (node_id, brand, unit, mrp, selling_price, in_stock, variant_mode)
  values (
    product.id, nullif(btrim(brand), ''), btrim(coalesce(weight ->> 'unit', unit)), mrp,
    selling_price, in_stock, new_mode
  )
  on conflict (node_id) do update set
    brand = excluded.brand, unit = excluded.unit, mrp = excluded.mrp,
    selling_price = excluded.selling_price, variant_mode = excluded.variant_mode
  returning d.in_stock into stock_now;

  delete from public.size_variant v
  where v.product_node_id = product.id and v.label <> all (picked);
  if new_mode = 'size' then
    insert into public.size_variant
      (product_node_id, size_template_id, label, mrp, selling_price, in_stock, image_url, sort_order)
    select
      product.id, save_details.size_template_id, s.label, coalesce(s.mrp, s.selling_price),
      s.selling_price, coalesce(s.in_stock, true), s.image_url, s.place
    from rows from (
      jsonb_to_recordset(sizes)
        as (label text, selling_price integer, mrp integer, in_stock boolean, image_url text)
    ) with ordinality as s (label, selling_price, mrp, in_stock, image_url, place)
    on conflict (product_node_id, label) do update set
      size_template_id = excluded.size_template_id, mrp = excluded.mrp,
      selling_price = excluded.selling_price, image_url = excluded.image_url,
      sort_order = excluded.sort_order;
  end if;

  delete from public.weight_config w
  where w.product_node_id = product.id and new_mode <> 'weight';
  if new_mode = 'weight' then
    insert into public.weight_config
      (product_node_id, unit, price_per_unit, mrp_per_unit, min_qty, max_qty, step, in_stock)
    select
      product.id, w.unit, w.price_per_unit, w.mrp_per_unit, w.min_qty, w.max_qty,
      coalesce(w.step, 0.25), stock_now
    from jsonb_to_record(weight) as w (
      unit public.weight_unit, price_per_unit integer, mrp_per_unit integer,
      min_qty numeric, max_qty numeric, step numeric
    )
    on conflict (product_node_id) do update set
      unit = excluded.unit, price_per_unit = excluded.price_per_unit,
      mrp_per_unit = excluded.mrp_per_unit, min_qty = excluded.min_qty,
      max_qty = excluded.max_qty, step = excluded.step;
  end if;
end;
$$;
-- It writes without asking who is calling, so only the functions below may use it.
revoke all on function private.save_details from public;

create or replace function public.add_product(
  shop_id uuid, parent_id uuid, name text, unit text default null,
  selling_price integer default null, mrp integer default null, brand text default null,
  image_urls text[] default '{}', in_stock boolean default true,
  size_template_id uuid default null, sizes jsonb default null, weight jsonb default null,
  new_id uuid default gen_random_uuid()
)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.add_node(new_id, shop_id, parent_id, 'product', name, image_urls);
begin
  -- The same tap sent twice: the first one saved everything.
  if not exists (select 1 from public.product_details d where d.node_id = node.id) then
    perform private.save_details(
      node, brand, unit, selling_price, mrp, in_stock, size_template_id, sizes, weight
    );
  end if;
  return node;
end;
$$;

-- Editing -----------------------------------------------------------------------

-- Saving a product as a category converts it (R2, R3, R5) and drops its prices.
create function public.edit_category(node_id uuid, name text, image_url text default null)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := public.convert_to_category(node_id);
begin
  update public.catalog_node n set
    name = btrim(edit_category.name), image_urls = array_remove(array[image_url], null)
  where n.id = node.id
  returning * into node;
  return node;
end;
$$;

-- Saving a category as a product converts it (R2, R6). It then starts in stock.
create function public.edit_product(
  node_id uuid, name text, unit text default null, selling_price integer default null,
  mrp integer default null, brand text default null, image_urls text[] default '{}',
  size_template_id uuid default null, sizes jsonb default null, weight jsonb default null
)
returns public.catalog_node
language plpgsql
security definer
set search_path = ''
as $$
declare
  node public.catalog_node := private.node_to_change(node_id);
begin
  if node.node_type = 'category' then
    if public.child_kind(node) <> 'empty' then
      perform private.refuse('R6', 'Empty this category first.');
    end if;
    perform private.check_place(node.shop_id, node.parent_id, node.id, 'product', 0);
  end if;

  update public.catalog_node n set
    node_type = 'product', name = btrim(edit_product.name), image_urls = edit_product.image_urls
  where n.id = node.id
  returning * into node;
  perform private.save_details(
    node, brand, unit, selling_price, mrp, true, size_template_id, sizes, weight
  );
  return node;
end;
$$;

-- Stock ------------------------------------------------------------------------

-- A product, or one of its sizes. Each keeps its own switch, so a product that is back in
-- stock still has the sizes that ran out. It needs only stock.edit, and no catalogue lock.
create function public.set_stock(node_id uuid, in_stock boolean, size_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  in_shop uuid := (select n.shop_id from public.catalog_node n where n.id = set_stock.node_id);
begin
  if in_shop is null then
    raise sqlstate 'PT404' using message = 'This item no longer exists.';
  end if;
  perform private.require_permission(in_shop, 'stock.edit');

  if size_id is not null then
    update public.size_variant v set in_stock = set_stock.in_stock
    where v.id = size_id and v.product_node_id = set_stock.node_id;
    if not found then
      raise sqlstate 'PT404' using message = 'This size no longer exists.';
    end if;
    return;
  end if;

  update public.product_details d set in_stock = set_stock.in_stock
  where d.node_id = set_stock.node_id;
  if not found then
    raise sqlstate 'PT404' using message = 'This product no longer exists.';
  end if;
  update public.weight_config w set in_stock = set_stock.in_stock
  where w.product_node_id = set_stock.node_id;
end;
$$;

-- Order ------------------------------------------------------------------------

-- node_ids is the level from top to bottom, and parent_id is null for the top level. Items
-- that were added meanwhile go below it. Items that were deleted or moved are skipped.
create function public.reorder_level(shop_id uuid, parent_id uuid, node_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_permission(shop_id, 'catalogue.edit');
  perform private.lock_catalogue(shop_id);

  update public.catalog_node n set sort_order = level.place
  from (
    select c.id, row_number() over (
      order by array_position(node_ids, c.id), c.sort_order, c.id
    ) as place
    from public.catalog_node c
    where c.shop_id = reorder_level.shop_id
      and c.parent_id is not distinct from reorder_level.parent_id
  ) level
  where n.id = level.id;
end;
$$;

revoke all on function
  public.edit_category, public.edit_product, public.set_stock, public.reorder_level
from public, anon;
grant execute on function
  public.edit_category, public.edit_product, public.set_stock, public.reorder_level
to authenticated, service_role;
