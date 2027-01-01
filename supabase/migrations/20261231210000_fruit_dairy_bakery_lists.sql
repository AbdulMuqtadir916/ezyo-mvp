-- Issue #95: the lists of Fruits, Dairy and Bakery to start with, from docs/10-catalogue-portal.md.
-- As with the meat list, everything is a draft. A Super Admin publishes it after it was checked
-- with a real shop.
--
-- Nothing is sold in sizes here: "Needs a price" asks for one price, so half a kilo of cake would
-- cost as much as a kilo. Cakes go by weight, and each pack of milk is an item of its own.
--
-- A list that has something in it already is left alone, and so is a kind of shop that is gone.

do $$
declare
  lists jsonb := (
    select coalesce(jsonb_object_agg(c.name, c.id), '{}') from public.shop_category c
    where not exists (select 1 from public.list_node n where n.shop_category_id = c.id)
  );
  list uuid;
  item record;
  category text;
  place uuid;
  found_id uuid;
begin
  for item in
    select t.shop, t.path::text[] as path, t.name, t.variant_mode::public.variant_mode as variant_mode,
      t.unit, t.min_qty::numeric as min_qty, t.max_qty::numeric as max_qty, t.step::numeric as step
    from (values
      ('Fruits', '{"Everyday fruits"}', 'Yellow banana', 'none', 'dozen', null, null, null),
      ('Fruits', '{"Everyday fruits"}', 'Chakkerakeli banana', 'none', 'dozen', null, null, null),
      ('Fruits', '{"Everyday fruits"}', 'Apple', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Everyday fruits"}', 'Orange', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Everyday fruits"}', 'Mosambi/sweet lime', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Everyday fruits"}', 'Papaya', 'weight', 'kg', 1, 5, 0.5),
      ('Fruits', '{"Everyday fruits"}', 'Pomegranate', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Everyday fruits"}', 'Guava', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Everyday fruits"}', 'Pineapple', 'none', 'piece', null, null, null),
      ('Fruits', '{"Everyday fruits"}', 'Watermelon', 'weight', 'kg', 2, 10, 0.5),
      ('Fruits', '{"Everyday fruits"}', 'Muskmelon', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Everyday fruits"}', 'Sapota/chikoo', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Seasonal fruits","Mangoes"}', 'Banganapalli mango', 'weight', 'kg', 1, 10, 0.5),
      ('Fruits', '{"Seasonal fruits","Mangoes"}', 'Himayat mango', 'weight', 'kg', 1, 10, 0.5),
      ('Fruits', '{"Seasonal fruits","Mangoes"}', 'Dasheri mango', 'weight', 'kg', 1, 10, 0.5),
      ('Fruits', '{"Seasonal fruits","Mangoes"}', 'Kesar mango', 'weight', 'kg', 1, 10, 0.5),
      ('Fruits', '{"Seasonal fruits","Mangoes"}', 'Totapuri mango', 'weight', 'kg', 1, 10, 0.5),
      ('Fruits', '{"Seasonal fruits","Mangoes"}', 'Raw mango', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Seasonal fruits","Grapes"}', 'Green seedless grapes', 'weight', 'kg', 0.25, 5, 0.25),
      ('Fruits', '{"Seasonal fruits","Grapes"}', 'Black seedless grapes', 'weight', 'kg', 0.25, 5, 0.25),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Custard apple/sitaphal', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Jamun/neredu', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Jackfruit pieces', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Strawberry box', 'none', 'box', null, null, null),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Lychee', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Plum', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Pear', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Ber/regi pandu', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Seasonal fruits","Other seasonal fruits"}', 'Ice apple/munjalu, 6', 'none', 'pack', null, null, null),
      ('Fruits', '{"Imported fruits"}', 'Kiwi, 3', 'none', 'pack', null, null, null),
      ('Fruits', '{"Imported fruits"}', 'Dragon fruit', 'none', 'piece', null, null, null),
      ('Fruits', '{"Imported fruits"}', 'Avocado', 'none', 'piece', null, null, null),
      ('Fruits', '{"Imported fruits"}', 'Blueberry box', 'none', 'box', null, null, null),
      ('Fruits', '{"Imported fruits"}', 'Red globe grapes', 'weight', 'kg', 0.25, 5, 0.25),
      ('Fruits', '{"Imported fruits"}', 'Imported apple', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Imported fruits"}', 'Imported orange', 'weight', 'kg', 0.5, 5, 0.5),
      ('Fruits', '{"Coconut"}', 'Tender coconut', 'none', 'piece', null, null, null),
      ('Fruits', '{"Coconut"}', 'Coconut', 'none', 'piece', null, null, null),
      ('Fruits', '{"Cut fruits and juice"}', 'Mixed fruit bowl', 'none', 'bowl', null, null, null),
      ('Fruits', '{"Cut fruits and juice"}', 'Cut watermelon', 'none', 'bowl', null, null, null),
      ('Fruits', '{"Cut fruits and juice"}', 'Cut papaya', 'none', 'bowl', null, null, null),
      ('Fruits', '{"Cut fruits and juice"}', 'Cut pineapple', 'none', 'bowl', null, null, null),
      ('Fruits', '{"Cut fruits and juice"}', 'Fresh orange juice', 'none', 'glass', null, null, null),
      ('Fruits', '{"Cut fruits and juice"}', 'Fresh mosambi juice', 'none', 'glass', null, null, null),
      ('Fruits', '{"Cut fruits and juice"}', 'Sugarcane juice', 'none', 'glass', null, null, null),
      ('Fruits', '{"Dates and dry fruits"}', 'Dates', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Dates and dry fruits"}', 'Almonds', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Dates and dry fruits"}', 'Cashews', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Dates and dry fruits"}', 'Raisins', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Dates and dry fruits"}', 'Pistachios', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Dates and dry fruits"}', 'Dried figs/anjeer', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Dates and dry fruits"}', 'Walnuts', 'weight', 'kg', 0.25, 3, 0.25),
      ('Fruits', '{"Fruit baskets"}', 'Small fruit basket', 'none', 'basket', null, null, null),
      ('Fruits', '{"Fruit baskets"}', 'Large fruit basket', 'none', 'basket', null, null, null),
      ('Fruits', '{"Fruit baskets"}', 'Pooja fruits set', 'none', 'set', null, null, null),
      ('Dairy', '{"Milk"}', 'Toned milk, 500 ml', 'none', 'packet', null, null, null),
      ('Dairy', '{"Milk"}', 'Toned milk, 1 litre', 'none', 'packet', null, null, null),
      ('Dairy', '{"Milk"}', 'Full cream milk, 500 ml', 'none', 'packet', null, null, null),
      ('Dairy', '{"Milk"}', 'Full cream milk, 1 litre', 'none', 'packet', null, null, null),
      ('Dairy', '{"Milk"}', 'Double toned milk, 500 ml', 'none', 'packet', null, null, null),
      ('Dairy', '{"Milk"}', 'Loose cow milk', 'weight', 'litre', 0.5, 5, 0.5),
      ('Dairy', '{"Milk"}', 'Loose buffalo milk', 'weight', 'litre', 0.5, 5, 0.5),
      ('Dairy', '{"Milk"}', 'Flavoured milk, 200 ml', 'none', 'bottle', null, null, null),
      ('Dairy', '{"Curd and buttermilk"}', 'Curd, 500 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Curd and buttermilk"}', 'Curd, 1 kg', 'none', 'packet', null, null, null),
      ('Dairy', '{"Curd and buttermilk"}', 'Loose curd', 'weight', 'kg', 0.5, 5, 0.5),
      ('Dairy', '{"Curd and buttermilk"}', 'Buttermilk, 200 ml', 'none', 'packet', null, null, null),
      ('Dairy', '{"Curd and buttermilk"}', 'Sweet lassi, 200 ml', 'none', 'packet', null, null, null),
      ('Dairy', '{"Curd and buttermilk"}', 'Yogurt cup, 100 g', 'none', 'cup', null, null, null),
      ('Dairy', '{"Paneer and cheese"}', 'Loose paneer', 'weight', 'kg', 0.25, 3, 0.25),
      ('Dairy', '{"Paneer and cheese"}', 'Paneer, 200 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Paneer and cheese"}', 'Malai paneer, 200 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Paneer and cheese"}', 'Cheese slices, 200 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Paneer and cheese"}', 'Cheese cubes, 200 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Paneer and cheese"}', 'Cheese block, 200 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Paneer and cheese"}', 'Mozzarella cheese, 200 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Butter, ghee and cream"}', 'Salted butter, 100 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Butter, ghee and cream"}', 'Salted butter, 500 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Butter, ghee and cream"}', 'White butter', 'weight', 'kg', 0.25, 2, 0.25),
      ('Dairy', '{"Butter, ghee and cream"}', 'Cow ghee, 500 ml', 'none', 'jar', null, null, null),
      ('Dairy', '{"Butter, ghee and cream"}', 'Cow ghee, 1 litre', 'none', 'jar', null, null, null),
      ('Dairy', '{"Butter, ghee and cream"}', 'Buffalo ghee, 500 ml', 'none', 'jar', null, null, null),
      ('Dairy', '{"Butter, ghee and cream"}', 'Buffalo ghee, 1 litre', 'none', 'jar', null, null, null),
      ('Dairy', '{"Butter, ghee and cream"}', 'Fresh cream, 200 ml', 'none', 'packet', null, null, null),
      ('Dairy', '{"Khoya and sweets","Khoya and milk products"}', 'Khoya/kova', 'weight', 'kg', 0.25, 3, 0.25),
      ('Dairy', '{"Khoya and sweets","Khoya and milk products"}', 'Condensed milk, 400 g', 'none', 'tin', null, null, null),
      ('Dairy', '{"Khoya and sweets","Khoya and milk products"}', 'Milk powder, 500 g', 'none', 'packet', null, null, null),
      ('Dairy', '{"Khoya and sweets","Milk sweets"}', 'Doodh peda', 'weight', 'kg', 0.25, 3, 0.25),
      ('Dairy', '{"Khoya and sweets","Milk sweets"}', 'Kalakand', 'weight', 'kg', 0.25, 3, 0.25),
      ('Dairy', '{"Khoya and sweets","Milk sweets"}', 'Rasgulla', 'weight', 'kg', 0.25, 3, 0.25),
      ('Dairy', '{"Khoya and sweets","Milk sweets"}', 'Rasmalai, 2', 'none', 'pack', null, null, null),
      ('Dairy', '{"Khoya and sweets","Milk sweets"}', 'Basundi', 'weight', 'kg', 0.25, 3, 0.25),
      ('Dairy', '{"Khoya and sweets","Milk sweets"}', 'Shrikhand', 'weight', 'kg', 0.25, 3, 0.25),
      ('Dairy', '{"Ice cream and kulfi"}', 'Vanilla ice cream, 500 ml', 'none', 'tub', null, null, null),
      ('Dairy', '{"Ice cream and kulfi"}', 'Chocolate ice cream, 500 ml', 'none', 'tub', null, null, null),
      ('Dairy', '{"Ice cream and kulfi"}', 'Butterscotch ice cream, 500 ml', 'none', 'tub', null, null, null),
      ('Dairy', '{"Ice cream and kulfi"}', 'Mango ice cream, 500 ml', 'none', 'tub', null, null, null),
      ('Dairy', '{"Ice cream and kulfi"}', 'Malai kulfi', 'none', 'piece', null, null, null),
      ('Dairy', '{"Bread and eggs"}', 'White bread', 'none', 'packet', null, null, null),
      ('Dairy', '{"Bread and eggs"}', 'Brown bread', 'none', 'packet', null, null, null),
      ('Dairy', '{"Bread and eggs"}', 'Eggs, 6', 'none', 'pack', null, null, null),
      ('Dairy', '{"Bread and eggs"}', 'Eggs, 12', 'none', 'pack', null, null, null),
      ('Dairy', '{"Bread and eggs"}', 'Eggs, 30', 'none', 'pack', null, null, null),
      ('Bakery', '{"Cakes","Birthday cakes"}', 'Chocolate truffle cake', 'weight', 'kg', 0.5, 5, 0.5),
      ('Bakery', '{"Cakes","Birthday cakes"}', 'Black forest cake', 'weight', 'kg', 0.5, 5, 0.5),
      ('Bakery', '{"Cakes","Birthday cakes"}', 'Butterscotch cake', 'weight', 'kg', 0.5, 5, 0.5),
      ('Bakery', '{"Cakes","Birthday cakes"}', 'Pineapple cake', 'weight', 'kg', 0.5, 5, 0.5),
      ('Bakery', '{"Cakes","Birthday cakes"}', 'Vanilla cake', 'weight', 'kg', 0.5, 5, 0.5),
      ('Bakery', '{"Cakes","Birthday cakes"}', 'Red velvet cake', 'weight', 'kg', 0.5, 5, 0.5),
      ('Bakery', '{"Cakes","Birthday cakes"}', 'Fresh fruit cake', 'weight', 'kg', 0.5, 5, 0.5),
      ('Bakery', '{"Cakes","Birthday cakes"}', 'Photo cake', 'weight', 'kg', 1, 5, 0.5),
      ('Bakery', '{"Cakes","Pastries"}', 'Chocolate pastry', 'none', 'piece', null, null, null),
      ('Bakery', '{"Cakes","Pastries"}', 'Black forest pastry', 'none', 'piece', null, null, null),
      ('Bakery', '{"Cakes","Pastries"}', 'Pineapple pastry', 'none', 'piece', null, null, null),
      ('Bakery', '{"Cakes","Pastries"}', 'Butterscotch pastry', 'none', 'piece', null, null, null),
      ('Bakery', '{"Cakes","Tea cakes"}', 'Plum cake', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Cakes","Tea cakes"}', 'Sponge cake', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Cakes","Tea cakes"}', 'Fruit cake slice', 'none', 'piece', null, null, null),
      ('Bakery', '{"Cakes","Tea cakes"}', 'Chocolate muffin', 'none', 'piece', null, null, null),
      ('Bakery', '{"Cakes","Tea cakes"}', 'Vanilla cupcake', 'none', 'piece', null, null, null),
      ('Bakery', '{"Cakes","Tea cakes"}', 'Chocolate brownie', 'none', 'piece', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'White bread', 'none', 'packet', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'Brown bread', 'none', 'packet', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'Milk bread', 'none', 'packet', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'Pav, 6', 'none', 'pack', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'Burger bun, 4', 'none', 'pack', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'Sweet bun', 'none', 'piece', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'Cream bun', 'none', 'piece', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'Dil pasand', 'none', 'piece', null, null, null),
      ('Bakery', '{"Bread and buns"}', 'Dil khush', 'none', 'piece', null, null, null),
      ('Bakery', '{"Biscuits and rusk"}', 'Osmania biscuits', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Biscuits and rusk"}', 'Fruit biscuits', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Biscuits and rusk"}', 'Salt biscuits', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Biscuits and rusk"}', 'Butter biscuits', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Biscuits and rusk"}', 'Coconut biscuits', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Biscuits and rusk"}', 'Cashew biscuits', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Biscuits and rusk"}', 'Chocolate cookies', 'weight', 'kg', 0.25, 3, 0.25),
      ('Bakery', '{"Biscuits and rusk"}', 'Rusk', 'none', 'packet', null, null, null),
      ('Bakery', '{"Biscuits and rusk"}', 'Khara', 'none', 'packet', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Vegetable puff', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Egg puff', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Chicken puff', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Paneer puff', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Chicken roll', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Vegetable samosa', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Onion samosa', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Vegetable sandwich', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Chicken sandwich', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Chicken burger', 'none', 'piece', null, null, null),
      ('Bakery', '{"Puffs and savouries"}', 'Vegetable pizza', 'none', 'piece', null, null, null),
      ('Bakery', '{"Party needs"}', 'Birthday candles', 'none', 'pack', null, null, null),
      ('Bakery', '{"Party needs"}', 'Number candle', 'none', 'piece', null, null, null),
      ('Bakery', '{"Party needs"}', 'Party caps, 10', 'none', 'pack', null, null, null),
      ('Bakery', '{"Party needs"}', 'Balloons, 25', 'none', 'pack', null, null, null),
      ('Bakery', '{"Party needs"}', 'Cake knife', 'none', 'piece', null, null, null),
      ('Bakery', '{"Party needs"}', 'Party popper', 'none', 'piece', null, null, null)
    ) as t (shop, path, name, variant_mode, unit, min_qty, max_qty, step)
  loop
    list := (lists ->> item.shop)::uuid;
    continue when list is null;
    place := null;
    foreach category in array item.path loop
      select n.id into found_id from public.list_node n
      where n.shop_category_id = list and n.parent_id is not distinct from place and n.name = category;
      if not found then
        insert into public.list_node (shop_category_id, parent_id, node_type, name, depth, sort_order)
        values (list, place, 'category', category, private.depth_in_list(place),
          private.bottom_of_list(list, place))
        returning id into found_id;
      end if;
      place := found_id;
    end loop;

    insert into public.list_node (shop_category_id, parent_id, node_type, name, depth, sort_order)
    values (list, place, 'product', item.name, private.depth_in_list(place),
      private.bottom_of_list(list, place))
    returning id into found_id;
    insert into public.list_item
      (node_id, shop_category_id, unit, variant_mode, min_qty, max_qty, step)
    values (found_id, list, item.unit, item.variant_mode, item.min_qty, item.max_qty, item.step);
  end loop;
end;
$$;
