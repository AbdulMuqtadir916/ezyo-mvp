-- Shop categories and the admin size templates (issue #6). Real shops need them too, so
-- they are not part of the test data in seed.sql. Super Admin can change them later.

insert into public.shop_category (name) values
  ('Grocery'), ('Meat and fish'), ('Bakery'), ('Clothing'), ('Footwear')
on conflict (name) do nothing;

insert into public.size_template (name, "values", linked_shop_category_ids)
select t.name, t.labels, array(select c.id from public.shop_category c where c.name = any (t.linked_to))
from (values
  ('Clothing – Letters', '{XS,S,M,L,XL,XXL}'::text[], '{Clothing}'::text[]),
  ('Kids age', '{2–3Y,4–5Y,6–7Y,8–9Y,10–11Y,12–13Y}', '{Clothing}'),
  ('Free size', '{Free size}', '{Clothing}'),
  ('Footwear UK', '{6,7,8,9,10,11}', '{Footwear,Clothing}'),
  ('Packs', '{500g,1kg,5kg}', '{Grocery,"Meat and fish"}'),
  ('Volume', '{500ml,1L,5L}', '{Grocery}'),
  ('Cake', '{½ kg,1 kg}', '{Bakery}')
) as t (name, labels, linked_to)
where not exists (
  select 1 from public.size_template s where s.name = t.name and s.owner_shop_id is null
);
