-- Issue #13: what a customer can see in a shop, at any depth.
-- Shop staff can read their own hidden items, so row-level security alone would show those
-- to them while they shop. Here nobody gets a hidden node or anything below one.
create function public.visible_nodes(shop_id uuid)
returns setof public.catalog_node
language sql
stable
security definer
set search_path = ''
as $$
  with recursive seen as (
    select n.id from public.catalog_node n
    where n.shop_id = visible_nodes.shop_id and n.parent_id is null and not n.is_hidden
    union all
    select n.id from seen
    join public.catalog_node n on n.parent_id = seen.id
    where not n.is_hidden
  )
  select n.* from public.catalog_node n
  where private.me() is not null and n.id in (select seen.id from seen);
$$;
revoke all on function public.visible_nodes(uuid) from public, anon;
grant execute on function public.visible_nodes(uuid) to authenticated, service_role;
