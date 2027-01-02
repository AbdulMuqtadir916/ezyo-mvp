-- Issue #95, part 2: the meat list to start with, from docs/10-catalogue-portal.md. Everything in
-- it is a draft. A Super Admin publishes it after it was checked with a real shop.
--
-- A list that has something in it already is left alone.

do $$
declare
  list uuid := (select c.id from public.shop_category c where c.name = 'Meat and fish');
  item record;
  category text;
  place uuid;
  found_id uuid;
begin
  if list is null or exists (select 1 from public.list_node n where n.shop_category_id = list) then
    raise notice 'The meat list is not added.';
    return;
  end if;

  for item in
    select * from (values
      ('{Mutton,"With bones"}'::text[], 'Mutton curry cut', 'weight'::public.variant_mode, 'kg', 0.5::numeric, 5::numeric, 0.25::numeric),
      ('{Mutton,"With bones"}', 'Mutton biryani cut', 'weight', 'kg', 0.5, 10, 0.5),
      ('{Mutton,"With bones"}', 'Mutton chops', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Mutton,"With bones"}', 'Mutton leg/raan', 'weight', 'kg', 1, 5, 0.5),
      ('{Mutton,"With bones"}', 'Mutton soup bones', 'weight', 'kg', 0.5, 3, 0.5),
      ('{Mutton,Boneless}', 'Boneless mutton', 'weight', 'kg', 0.25, 5, 0.25),
      ('{Mutton,Boneless}', 'Mutton keema', 'weight', 'kg', 0.25, 5, 0.25),
      ('{Mutton,"Body parts"}', 'Mutton liver/kaleji', 'weight', 'kg', 0.25, 2, 0.25),
      ('{Mutton,"Body parts"}', 'Mutton kidney/gurda', 'weight', 'kg', 0.25, 2, 0.25),
      ('{Mutton,"Body parts"}', 'Mutton boti/tripe', 'weight', 'kg', 0.5, 3, 0.25),
      ('{Mutton,"Body parts"}', 'Mutton paya, set of 4', 'none', 'set', null, null, null),
      ('{Mutton,"Body parts"}', 'Mutton brain/bheja', 'none', 'piece', null, null, null),
      ('{Mutton,"Body parts"}', 'Mutton head', 'none', 'piece', null, null, null),
      ('{Chicken,"With bones"}', 'Chicken curry cut with skin', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Chicken,"With bones"}', 'Chicken curry cut without skin', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Chicken,"With bones"}', 'Chicken biryani cut', 'weight', 'kg', 0.5, 10, 0.5),
      ('{Chicken,"With bones"}', 'Chicken drumsticks', 'weight', 'kg', 0.5, 3, 0.25),
      ('{Chicken,"With bones"}', 'Chicken wings', 'weight', 'kg', 0.5, 3, 0.25),
      ('{Chicken,"With bones"}', 'Whole chicken', 'weight', 'kg', 1, 5, 0.5),
      ('{Chicken,"With bones"}', 'Country chicken/natu kodi', 'weight', 'kg', 1, 5, 0.5),
      ('{Chicken,Boneless}', 'Boneless chicken', 'weight', 'kg', 0.25, 5, 0.25),
      ('{Chicken,Boneless}', 'Chicken keema', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Chicken,"Body parts"}', 'Chicken liver', 'weight', 'kg', 0.25, 2, 0.25),
      ('{Chicken,"Body parts"}', 'Chicken gizzard', 'weight', 'kg', 0.25, 2, 0.25),
      ('{"Beef (buffalo)","With bones"}', 'Buffalo curry cut', 'weight', 'kg', 0.5, 5, 0.25),
      ('{"Beef (buffalo)","With bones"}', 'Buffalo ribs', 'weight', 'kg', 0.5, 5, 0.25),
      ('{"Beef (buffalo)","With bones"}', 'Buffalo soup bones', 'weight', 'kg', 0.5, 3, 0.5),
      ('{"Beef (buffalo)",Boneless}', 'Boneless buffalo', 'weight', 'kg', 0.25, 5, 0.25),
      ('{"Beef (buffalo)",Boneless}', 'Buffalo keema', 'weight', 'kg', 0.25, 5, 0.25),
      ('{"Beef (buffalo)","Body parts"}', 'Buffalo liver', 'weight', 'kg', 0.25, 2, 0.25),
      ('{"Beef (buffalo)","Body parts"}', 'Buffalo paya, set of 4', 'none', 'set', null, null, null),
      ('{"Beef (buffalo)","Body parts"}', 'Buffalo tongue', 'none', 'piece', null, null, null),
      ('{Fish,"River fish"}', 'Rohu', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"River fish"}', 'Catla/bocha', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"River fish"}', 'Murrel/korameenu', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"River fish"}', 'Tilapia', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"River fish"}', 'Grass carp/gaddi chepa', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"Sea fish"}', 'Black pomfret', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"Sea fish"}', 'White pomfret', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"Sea fish"}', 'Seer fish/vanjaram', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"Sea fish"}', 'Tuna', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"Sea fish"}', 'Mackerel', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"Sea fish"}', 'Sardine', 'weight', 'kg', 0.5, 5, 0.25),
      ('{Fish,"Boneless fish"}', 'Boneless murrel', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Boneless fish"}', 'Boneless basa', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Boneless fish"}', 'Boneless seer fish', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Prawns and lobster","With shell"}', 'Tiger prawns with shell', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Prawns and lobster","With shell"}', 'White prawns with shell', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Prawns and lobster","With shell"}', 'Small prawns with shell', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Prawns and lobster","With shell"}', 'Lobster with shell', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Prawns and lobster","Without shell"}', 'Tiger prawns without shell', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Prawns and lobster","Without shell"}', 'White prawns without shell', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,"Prawns and lobster","Without shell"}', 'Small prawns without shell', 'weight', 'kg', 0.25, 3, 0.25),
      ('{Fish,Crabs}', 'Blue sea crab', 'weight', 'kg', 0.5, 3, 0.25),
      ('{Fish,Crabs}', 'Three-spot crab', 'weight', 'kg', 0.5, 3, 0.25),
      ('{Fish,Crabs}', 'Mud crab', 'weight', 'kg', 0.5, 3, 0.25),
      ('{Eggs}', 'Eggs, 6', 'none', 'pack', null, null, null),
      ('{Eggs}', 'Eggs, 12', 'none', 'pack', null, null, null),
      ('{Eggs}', 'Eggs, 30', 'none', 'pack', null, null, null),
      ('{Eggs}', 'Country eggs, 6', 'none', 'pack', null, null, null)
    ) as t (path, name, variant_mode, unit, min_qty, max_qty, step)
  loop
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
