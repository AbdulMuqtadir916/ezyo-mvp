# 04. Data model

Source: studio step 6, section 8 of [EZYO_MVP_PLAN.md](source/EZYO_MVP_PLAN.md) plus the build plan's additions. One Postgres database in Supabase (Mumbai). All ids are UUIDs; money is stored in paise as integers.

## Entity relationships

```mermaid
erDiagram
  profiles ||--o{ shop : owns
  profiles ||--o{ staff_member : "is staff"
  profiles ||--o{ customer_address : has
  profiles ||--o{ order : places
  profiles ||--o{ device : "gets push on"
  shop_category ||--o{ shop : classifies
  shop ||--o{ catalog_node : has
  catalog_node ||--o{ catalog_node : parent
  catalog_node ||--o| product_details : "if product"
  catalog_node ||--o{ size_variant : "size mode"
  catalog_node ||--o| weight_config : "weight mode"
  size_template ||--o{ size_variant : labels
  shop ||--o{ staff_member : employs
  shop ||--|| subscription : pays
  shop ||--o{ order : receives
  order ||--o{ order_item : contains
  order ||--o{ order_event : history
  catalog_node ||--o{ order_item : "ordered as"
  shop ||--o{ activity_log : records
```

## Tables

| Table | Key columns | Notes |
|---|---|---|
| profiles | id (= auth user), phone, name, is_super_admin, referred_by_shop | One row per person, whatever roles they hold |
| customer_address | id, user_id, label, address, landmark, lat, lng | Needed for the radius check |
| shop_category | id, name, icon | Admin-owned |
| shop | id, owner_user_id, shop_category_id, name, lat, lng, address, opening_hours, delivery_radius_km, min_order_value?, delivery_fee, free_delivery_above?, accepted_payment_methods[], upi_id?, upi_qr_url? | Exactly one category |
| catalog_node | id, shop_id, parent_id?, node_type (category/product), name, image_urls[], sort_order, is_hidden, depth, child_kind (derived) | Depth 1 to 5; R1 to R9 enforced in the database and server |
| product_details | node_id, brand?, unit, mrp?, selling_price?, in_stock, variant_mode (none/size/weight) | 1:1 with a product node |
| size_template | id, name, values[], owner (admin or shop_id), linked_shop_category_ids[] | Admin presets plus shop custom lists |
| size_variant | id, product_node_id, size_template_id, label, mrp, selling_price, in_stock, stock_count?, image_url?, sort_order | stock_count stored, no screen |
| weight_config | product_node_id, unit (kg/litre), price_per_unit, mrp_per_unit?, min_qty, max_qty, step (0.25), in_stock | One per weight product |
| order | id, idempotency_key (unique), shop_id, customer_id, status, items_total, delivery_fee, grand_total, payment_method_recorded?, reject_reason?, cancel_reason?, cancelled_by?, delivery_address_snapshot, created_at, accept_deadline, confirm_deadline? | |
| order_item | id, order_id, node_id, size_variant_id?, quantity?, ordered_weight?, actual_weight?, name_snapshot, unit_price, line_total, removed_by_seller | Snapshot at order time |
| order_event | id, order_id, from_status, to_status, actor_id, created_at | Status history and dashboard timings |
| staff_member | id, shop_id, user_id, role_preset, permissions{}, receives_order_alerts | Owner-managed |
| subscription | shop_id, status, paid_until, monthly_amount, owner_marked_paid_at, confirmed_by, payment_note | Offline, 3-day grace |
| activity_log | id, shop_id, actor_id, entity, entity_id, action, before, after, created_at | Written by triggers on every change |
| device | id, user_id, fcm_token, created_at, last_seen_at | One row per phone or browser that allowed push |
| app_setting | key, value | order_accept_timeout_min = 15, customer_confirm_timeout_min = 10 |

## Access patterns

| Pattern | Frequency | Index |
|---|---|---|
| Open shops within radius of a customer pin | Every home load | shop(lat, lng); filter in SQL with straight-line distance |
| Children of a node, ordered | Every tree view | catalog_node(shop_id, parent_id, sort_order) |
| Search a shop's products by name | Shop page | trigram index on catalog_node(name) per shop |
| Seller's open orders | Every few seconds via Realtime | order(shop_id, status, created_at) |
| Expired orders | Every minute | order(status, accept_deadline), order(status, confirm_deadline) |
| Recently ordered for a customer in a shop | Shop page | order(customer_id, shop_id, created_at) |

## Consistency, retention and backups

- Order state changes run in one transaction with their `order_event` and `activity_log` rows.
- Strong consistency everywhere: one Postgres primary.
- Supabase daily backups; migrations kept as SQL files in the repo and applied in order.
- Activity log kept for the whole pilot; no export screen.
