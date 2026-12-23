-- Issue #5: every change to orders, the catalogue, prices, stock, settings, staff,
-- subscriptions and admin settings writes who, what, before, after, shop and time.
-- Triggers do it in the same transaction, so no code path can skip the log.

create function private.log_change()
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
      changed ->> 'id', changed ->> 'node_id', changed ->> 'product_node_id', changed ->> 'shop_id'
    )::uuid,
    lower(tg_op),
    -- Without the customer's address: the order keeps it, and a log entry can't be changed.
    to_jsonb(old) - 'delivery_address_snapshot',
    to_jsonb(new) - 'delivery_address_snapshot'
  );
  return null;
end;
$$;

do $$
declare
  logged_table text;
begin
  foreach logged_table in array array[
    'shop', 'shop_category', 'staff_member', 'subscription', 'app_setting', 'size_template',
    'product_details', 'size_variant', 'weight_config', 'order'
  ] loop
    execute format(
      'create trigger log_change after insert or update or delete on public.%I
         for each row execute function private.log_change()',
      logged_table
    );
  end loop;
end;
$$;

-- depth is left out: moving a category changes it on everything below, and only the
-- move itself is worth a line in the log.
create trigger log_change
  after insert or delete or update of parent_id, node_type, name, image_urls, sort_order, is_hidden
  on public.catalog_node
  for each row execute function private.log_change();

-- node_id and size_variant_id are left out: deleting a product empties them on every
-- past order, and that is not a change to those orders.
create trigger log_change
  after insert or delete or update of
    quantity, ordered_weight, actual_weight, name_snapshot, unit_price, line_total, removed_by_seller
  on public.order_item
  for each row execute function private.log_change();

-- The order history. Code that changes an order's status must not write this itself.
create function private.record_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.order_event (order_id, from_status, to_status, actor_id)
    values (new.id, old.status, new.status, private.me());
  end if;
  return null;
end;
$$;
create trigger record_order_status
  after insert or update of status on public."order"
  for each row execute function private.record_order_status();
