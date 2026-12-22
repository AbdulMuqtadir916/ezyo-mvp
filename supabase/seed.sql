-- Test data for development (issue #6). `supabase db reset` loads it.
-- Safe to run again: it adds what is missing and leaves the rest alone.
--
-- Nothing here is a real person, phone number or address. The numbers are from the
-- range kept for fiction. Their login codes are set in Firebase and never written here.

-- People ----------------------------------------------------------------------

insert into public.profiles (phone, name, is_super_admin) values
  ('+16505550100', 'Test Super Admin', true),
  ('+16505550101', 'Test Owner, Fresh Basket', false),
  ('+16505550102', 'Test Owner, Style Corner', false),
  ('+16505550103', 'Test Order Handler', false),
  ('+16505550104', 'Test Catalogue Manager', false),
  ('+16505550105', 'Test Manager', false),
  ('+16505550106', 'Test Customer One', false),
  ('+16505550107', 'Test Customer Two', false)
on conflict (phone) do update set
  name = coalesce(public.profiles.name, excluded.name),
  is_super_admin = excluded.is_super_admin;

create function pg_temp.person(last_digits text) returns uuid
language sql as $$ select id from public.profiles where phone = '+16505550' || last_digits $$;

-- Two are close to both shops, the third is too far for either to deliver.
insert into public.customer_address (user_id, label, address, landmark, lat, lng)
select pg_temp.person(a.who), a.label, a.address, a.landmark, a.lat, a.lng
from (values
  ('106', 'Home', 'Test flat 1, Charminar Road, Hyderabad', 'Near Charminar', 17.3630, 78.4760),
  ('107', 'Home', 'Test flat 2, Pathergatti, Hyderabad', 'Near Charminar', 17.3660, 78.4770),
  ('107', 'Far away', 'Test flat 3, Hitec City, Hyderabad', null, 17.4435, 78.3772)
) as a (who, label, address, landmark, lat, lng)
where not exists (
  select 1 from public.customer_address c where c.user_id = pg_temp.person(a.who) and c.label = a.label
);

-- Shop categories and the admin size templates -----------------------------------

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

-- Shops ------------------------------------------------------------------------

-- Fresh Basket is open all day, so you can test at any hour. Style Corner has a lunch
-- break and is shut on Sundays, for testing the closed state.
insert into public.shop (
  code, owner_user_id, shop_category_id, name, lat, lng, address, opening_hours, delivery_radius_km,
  min_order_value, delivery_fee, free_delivery_above, accepted_payment_methods, upi_id
)
select
  s.code, pg_temp.person(s.who), (select c.id from public.shop_category c where c.name = s.category),
  s.name, s.lat, s.lng, s.address,
  (select jsonb_object_agg(d, s.periods) from unnest(s.days) d), s.radius,
  s.minimum, s.fee, s.free_above, s.methods, s.upi_id
from (values
  ('fresh-basket', '101', 'Grocery', 'Fresh Basket', 17.3616, 78.4747, 'Test shop 1, Charminar, Hyderabad',
    '[["00:00", "23:59"]]'::jsonb, '{mon,tue,wed,thu,fri,sat,sun}'::text[], 5,
    10000, 2000, 49900, '{cash,upi}'::public.payment_method[], 'fresh-basket@example'),
  ('style-corner', '102', 'Clothing', 'Style Corner', 17.3650, 78.4780, 'Test shop 2, Pathergatti, Hyderabad',
    '[["10:00", "13:30"], ["16:00", "21:00"]]', '{mon,tue,wed,thu,fri,sat}', 3,
    null, 0, null, '{cash}', null)
) as s (code, who, category, name, lat, lng, address, periods, days, radius, minimum, fee, free_above, methods, upi_id)
on conflict (code) do nothing;

insert into public.subscription (shop_id, status, paid_until, monthly_amount)
select id, 'active', '2027-12-31', 49900 from public.shop where code in ('fresh-basket', 'style-corner')
on conflict (shop_id) do nothing;

insert into public.staff_member (shop_id, user_id, role_preset, permissions, receives_order_alerts)
select (select s.id from public.shop s where s.code = m.shop_code), pg_temp.person(m.who), m.preset, m.permissions, m.alerts
from (values
  ('fresh-basket', '103', 'order_handler'::public.staff_role_preset,
    '{"orders.view": true, "orders.accept": true, "orders.update": true}'::jsonb, true),
  ('fresh-basket', '104', 'catalogue_manager',
    '{"catalogue.edit": true, "stock.edit": true}', false),
  ('style-corner', '105', 'manager',
    '{"orders.view": true, "orders.accept": true, "orders.update": true, "catalogue.edit": true, "stock.edit": true}', true)
) as m (shop_code, who, preset, permissions, alerts)
on conflict (shop_id, user_id) do nothing;

-- Catalogue ---------------------------------------------------------------------

-- Finds the item at a path like 'Dairy > Curd', or adds it at the bottom of its level.
create function pg_temp.item(shop_code text, path text, type public.node_type, hidden boolean default false)
returns uuid
language plpgsql
as $$
declare
  in_shop uuid := (select s.id from public.shop s where s.code = shop_code);
  names text[] := string_to_array(path, ' > ');
  parent uuid;
  item uuid;
begin
  for level in 1 .. cardinality(names) loop
    parent := item;
    select n.id into item from public.catalog_node n
    where n.shop_id = in_shop and n.parent_id is not distinct from parent and n.name = names[level];
    if item is null and level < cardinality(names) then
      raise exception 'Add "%" before "%"', names[level], path;
    end if;
  end loop;

  if item is null then
    insert into public.catalog_node (shop_id, parent_id, node_type, name, depth, is_hidden, sort_order)
    select in_shop, parent, type, names[cardinality(names)], cardinality(names), hidden,
      coalesce(max(n.sort_order), 0) + 1
    from public.catalog_node n
    where n.shop_id = in_shop and n.parent_id is not distinct from parent
    returning id into item;
  end if;
  return item;
end;
$$;

create function pg_temp.category(shop_code text, path text, hidden boolean default false) returns void
language sql as $$ select pg_temp.item(shop_code, path, 'category', hidden) $$;

create function pg_temp.product(
  shop_code text, path text, unit text, price integer, mrp integer default null, in_stock boolean default true
) returns void
language sql as $$
  insert into public.product_details (node_id, unit, selling_price, mrp, in_stock)
  values (pg_temp.item(shop_code, path, 'product'), unit, price, mrp, in_stock)
  on conflict (node_id) do nothing;
$$;

create function pg_temp.product_by_weight(
  shop_code text, path text, unit public.weight_unit, price integer, min numeric, max numeric, step numeric default 0.25
) returns void
language sql as $$
  insert into public.product_details (node_id, unit, variant_mode)
  values (pg_temp.item(shop_code, path, 'product'), unit::text, 'weight')
  on conflict (node_id) do nothing;
  insert into public.weight_config (product_node_id, unit, price_per_unit, min_qty, max_qty, step)
  values (pg_temp.item(shop_code, path, 'product'), unit, price, min, max, step)
  on conflict (product_node_id) do nothing;
$$;

-- sizes: [["1kg", <MRP>, <selling price>], ["5kg", <MRP>, <selling price>, "out of stock"]]
create function pg_temp.product_in_sizes(shop_code text, path text, unit text, template text, sizes jsonb)
returns void
language sql as $$
  insert into public.product_details (node_id, unit, variant_mode)
  values (pg_temp.item(shop_code, path, 'product'), unit, 'size')
  on conflict (node_id) do nothing;
  insert into public.size_variant
    (product_node_id, size_template_id, label, mrp, selling_price, in_stock, sort_order)
  select pg_temp.item(shop_code, path, 'product'), t.id, s.size ->> 0,
    (s.size ->> 1)::integer, (s.size ->> 2)::integer, s.size ->> 3 is null, s.position
  from public.size_template t, jsonb_array_elements(sizes) with ordinality as s (size, position)
  where t.name = template and t.owner_shop_id is null
  on conflict (product_node_id, label) do nothing;
$$;

do $$
begin
  perform pg_temp.category('fresh-basket', 'Vegetables');
  perform pg_temp.category('fresh-basket', 'Vegetables > Leafy');
  perform pg_temp.product('fresh-basket', 'Vegetables > Leafy > Spinach', 'bunch', 2000, 2500);
  perform pg_temp.product('fresh-basket', 'Vegetables > Leafy > Coriander', 'bunch', 1000, null, false);
  perform pg_temp.category('fresh-basket', 'Vegetables > Everyday');
  perform pg_temp.product_by_weight('fresh-basket', 'Vegetables > Everyday > Tomatoes', 'kg', 4000, 0.25, 10);
  perform pg_temp.product_by_weight('fresh-basket', 'Vegetables > Everyday > Onions', 'kg', 3500, 0.5, 20, 0.5);

  perform pg_temp.category('fresh-basket', 'Dairy');
  perform pg_temp.product('fresh-basket', 'Dairy > Toned milk', '500 ml pack', 2900);
  perform pg_temp.product('fresh-basket', 'Dairy > Curd', '400 g cup', 3500, 4000);
  perform pg_temp.product_by_weight('fresh-basket', 'Dairy > Loose buffalo milk', 'litre', 8000, 0.5, 5, 0.5);

  perform pg_temp.category('fresh-basket', 'Staples');
  perform pg_temp.category('fresh-basket', 'Staples > Rice');
  perform pg_temp.product_in_sizes('fresh-basket', 'Staples > Rice > Basmati rice', 'pack', 'Packs',
    '[["1kg", 16000, 14000], ["5kg", 75000, 65000]]');
  perform pg_temp.category('fresh-basket', 'Staples > Oil');
  perform pg_temp.product_in_sizes('fresh-basket', 'Staples > Oil > Sunflower oil', 'bottle', 'Volume',
    '[["500ml", 9500, 9000], ["1L", 18000, 16500], ["5L", 85000, 79900, "out of stock"]]');
  -- As deep as a shop can go: five categories with a product in the last one.
  perform pg_temp.category('fresh-basket', 'Staples > Pulses');
  perform pg_temp.category('fresh-basket', 'Staples > Pulses > Dal');
  perform pg_temp.category('fresh-basket', 'Staples > Pulses > Dal > Toor');
  perform pg_temp.product('fresh-basket', 'Staples > Pulses > Dal > Toor > Toor dal', '1 kg pack', 16500, 18000);
  perform pg_temp.category('fresh-basket', 'Staples > Pulses > Whole');
  perform pg_temp.category('fresh-basket', 'Staples > Pulses > Whole > Chana');
  perform pg_temp.category('fresh-basket', 'Staples > Pulses > Whole > Chana > Black chana');
  perform pg_temp.product('fresh-basket', 'Staples > Pulses > Whole > Chana > Black chana > Kala chana', '500 g pack', 6000);

  perform pg_temp.category('fresh-basket', 'Festival hampers', hidden => true);
  perform pg_temp.product('fresh-basket', 'Festival hampers > Dry fruit box', 'box', 89900, 99900);
  perform pg_temp.product('fresh-basket', 'Eggs', 'tray of 30', 21000);

  perform pg_temp.category('style-corner', 'Men');
  perform pg_temp.category('style-corner', 'Men > T-shirts');
  perform pg_temp.product_in_sizes('style-corner', 'Men > T-shirts > Plain cotton T-shirt', 'piece', 'Clothing – Letters',
    '[["S", 49900, 39900], ["M", 49900, 39900], ["L", 49900, 39900], ["XL", 54900, 44900, "out of stock"]]');
  perform pg_temp.category('style-corner', 'Men > Shoes');
  perform pg_temp.product_in_sizes('style-corner', 'Men > Shoes > Canvas shoes', 'pair', 'Footwear UK',
    '[["7", 129900, 99900], ["8", 129900, 99900], ["9", 129900, 99900]]');
  perform pg_temp.category('style-corner', 'Kids');
  perform pg_temp.product_in_sizes('style-corner', 'Kids > Cotton frock', 'piece', 'Kids age',
    '[["2–3Y", 79900, 59900], ["4–5Y", 84900, 64900]]');
  perform pg_temp.product('style-corner', 'Cotton cap', 'piece', 19900, 24900);
end;
$$;
