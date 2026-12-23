-- Issue #11: products that come in sizes or are sold by weight.
--
-- add_product takes the sizes or the weight prices along with everything else, so a
-- product is never saved without its prices. Without them it works as before.

-- An item keeps the path of its photos in the catalogue-images bucket, not a web address.
-- So a photo always comes from the folder of its own shop, never from another website.
create function private.are_photos_of(shop_id uuid, paths text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select not exists (
    select 1 from unnest(paths) path
    where path is null or path !~ ('^' || shop_id || '/[A-Za-z0-9_-]+\.(jpg|png|webp)$')
  );
$$;
alter table public.catalog_node add constraint catalog_node_photos_check
  check (private.are_photos_of(shop_id, image_urls));

-- sizes, in the order to show them: [{"label": "M", "selling_price": 29900, "mrp": 34900,
-- "in_stock": true, "image_url": "<shop_id>/<file name>"}]. Only label and selling_price
-- are needed. A size without an MRP gets its selling price as MRP.
create function private.add_sizes(product public.catalog_node, size_template_id uuid, sizes jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  labels text[];
begin
  -- An Ezyo list, or one this shop made.
  select t."values" into labels from public.size_template t
  where t.id = add_sizes.size_template_id
    and (t.owner_shop_id is null or t.owner_shop_id = product.shop_id);
  if not found then
    raise sqlstate 'PT404' using message = 'This size list no longer exists.';
  end if;
  if jsonb_array_length(sizes) = 0 then
    perform private.refuse('sizes', 'Tick at least one size.');
  end if;
  if exists (
    select 1 from jsonb_array_elements(sizes) s
    where s ->> 'label' is null or s ->> 'label' <> all (labels)
  ) then
    perform private.refuse('sizes', 'Pick the sizes from the list.');
  end if;
  if not private.are_photos_of(product.shop_id, array(
    select s ->> 'image_url' from jsonb_array_elements(sizes) s where s ->> 'image_url' is not null
  )) then
    raise check_violation using message = 'A photo has to be in the folder of its shop.';
  end if;

  insert into public.size_variant
    (product_node_id, size_template_id, label, mrp, selling_price, in_stock, image_url, sort_order)
  select
    product.id, add_sizes.size_template_id, s.label, coalesce(s.mrp, s.selling_price),
    s.selling_price, coalesce(s.in_stock, true), s.image_url, s.place
  from rows from (
    jsonb_to_recordset(sizes)
      as (label text, selling_price integer, mrp integer, in_stock boolean, image_url text)
  ) with ordinality as s (label, selling_price, mrp, in_stock, image_url, place);
end;
$$;
-- It writes without asking who is calling, so only the functions below may use it.
revoke all on function private.add_sizes from public;

-- weight: {"unit": "kg", "price_per_unit": 4000, "mrp_per_unit": 5000, "min_qty": 0.5,
-- "max_qty": 5, "step": 0.25}. mrp_per_unit and step can be left out. Its unit is also the
-- unit of the product.
drop function public.add_product(uuid, uuid, text, text, integer, integer, text, text[], boolean, uuid);
create function public.add_product(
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
  node public.catalog_node;
begin
  if sizes is not null and weight is not null then
    raise invalid_parameter_value using message = 'A product has sizes or a weight, not both.';
  end if;
  node := private.add_node(new_id, shop_id, parent_id, 'product', name, image_urls);
  -- The same tap sent twice: the first one saved everything.
  if exists (select 1 from public.product_details d where d.node_id = node.id) then
    return node;
  end if;

  insert into public.product_details
    (node_id, brand, unit, mrp, selling_price, in_stock, variant_mode)
  values (
    node.id, nullif(btrim(brand), ''), btrim(coalesce(weight ->> 'unit', unit)), mrp,
    selling_price, in_stock,
    (case when sizes is not null then 'size' when weight is not null then 'weight' else 'none' end)
      ::public.variant_mode
  );
  if sizes is not null then
    perform private.add_sizes(node, size_template_id, sizes);
  end if;
  if weight is not null then
    insert into public.weight_config
      (product_node_id, unit, price_per_unit, mrp_per_unit, min_qty, max_qty, step, in_stock)
    select
      node.id, w.unit, w.price_per_unit, w.mrp_per_unit, w.min_qty, w.max_qty,
      coalesce(w.step, 0.25), add_product.in_stock
    from jsonb_to_record(weight) as w (
      unit public.weight_unit, price_per_unit integer, mrp_per_unit integer,
      min_qty numeric, max_qty numeric, step numeric
    );
  end if;
  return node;
end;
$$;
revoke all on function public.add_product from public, anon;
grant execute on function public.add_product to authenticated, service_role;
