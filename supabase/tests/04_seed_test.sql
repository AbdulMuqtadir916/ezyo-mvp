-- Issue #6: the test data is complete and follows the catalogue rules.
-- It needs seed.sql loaded, which `supabase db reset` does.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create temp table seeded as
  select n.*, s.code from public.catalog_node n join public.shop s on s.id = n.shop_id
  where s.code in ('fresh-basket', 'style-corner');

select results_eq(
  $$ select s.code, p.phone from public.shop s join public.profiles p on p.id = s.owner_user_id
     where s.code in ('fresh-basket', 'style-corner') order by s.code $$,
  $$ values ('fresh-basket', '+16505550101'), ('style-corner', '+16505550102') $$, 'two shops with an owner each');
select results_eq(
  $$ select m.role_preset::text, count(*) from public.staff_member m join public.shop s on s.id = m.shop_id
     where s.code in ('fresh-basket', 'style-corner') group by 1 order by 1 $$,
  $$ values ('catalogue_manager', 1::bigint), ('manager', 1), ('order_handler', 1) $$, 'one staff member of each preset');
select set_eq(
  $$ select d.variant_mode::text from seeded n join public.product_details d on d.node_id = n.id $$,
  array['none', 'size', 'weight'], 'products in all three variant modes');
select is_empty(
  $$ select n.name from seeded n left join public.product_details d on d.node_id = n.id
     where (n.node_type = 'product') <> (d.node_id is not null)
       or (d.variant_mode = 'size') <> exists (select 1 from public.size_variant v where v.product_node_id = n.id)
       or (d.variant_mode = 'weight') <> exists (select 1 from public.weight_config w where w.product_node_id = n.id) $$,
  'every product has the prices its mode needs, and no category has any');
select is(
  (select count(*) from public.size_template where owner_shop_id is null and cardinality(linked_shop_category_ids) > 0),
  7::bigint, 'the seven size templates from the spec, each linked to a shop category');
select is_empty(
  $$ select v.label from seeded n join public.size_variant v on v.product_node_id = n.id
     join public.size_template t on t.id = v.size_template_id where v.label <> all (t."values") $$,
  'every size comes from its template');
select is_empty(
  $$ select parent_id from seeded where parent_id is not null group by parent_id having count(distinct node_type) > 1 $$,
  'no category mixes sub-categories and products');
select is_empty(
  $$ select c.name from seeded c left join seeded p on p.id = c.parent_id
     where c.depth <> coalesce(p.depth, 0) + 1 or p.node_type = 'product' $$,
  'every depth is right and nothing sits inside a product');

select * from finish();
rollback;
