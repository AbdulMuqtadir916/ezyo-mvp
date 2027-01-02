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
  item_field ||--o{ item_field_category : "only for"
  shop_category ||--o{ item_field_category : "has fields"
  shop ||--o{ catalog_node : has
  catalog_node ||--o{ catalog_node : parent
  catalog_node ||--o| product_details : "if product"
  catalog_node ||--o{ size_variant : "size mode"
  catalog_node ||--o| weight_config : "weight mode"
  size_template ||--o{ size_variant : labels
  shop_category ||--o{ list_node : "ready-made list"
  list_node ||--o{ list_node : parent
  list_node ||--o| list_item : "if item"
  size_template ||--o{ list_item : "sizes from"
  shop ||--o{ waiting_item : "needs a price"
  size_template ||--o{ waiting_item : "sizes from"
  shop ||--o{ staff_member : employs
  shop ||--|| subscription : pays
  shop ||--o{ order : receives
  order ||--o{ order_item : contains
  order ||--o{ order_event : history
  catalog_node |o--o{ order_item : "ordered as"
  shop ||--o{ activity_log : records
```

## Tables

| Table | Key columns | Notes |
|---|---|---|
| profiles | id, firebase_uid?, phone (unique), name?, is_super_admin, referred_by_shop? | One row per person, whatever roles they hold. `firebase_uid` is the login id. It is empty until the first OTP login, so owners and staff can be added by phone number first |
| customer_address | id, user_id, label, address, landmark?, lat, lng | Needed for the radius check |
| shop_category | id, name, icon?, image_url?, sort_order, is_hidden, find_words[] | The kinds of shops. Admin-owned. `image_url` is a path in `ezyo/`, see [06-security.md](06-security.md#catalogue-photos). `find_words` are explained in [05-api-and-flows.md](05-api-and-flows.md#super-admin) |
| shop | id, code (unique), owner_user_id, shop_category_id, name, lat, lng, address, opening_hours, delivery_radius_km, min_order_value?, delivery_fee, free_delivery_above?, accepted_payment_methods[], upi_phone?, upi_id?, upi_qr_url? | Exactly one category. `code` is the readable name in `?shop=<code>` links, set by the Super Admin. Accepting UPI needs a phone number (`upi_phone`, Indian, not always the one the owner logs in with), a UPI ID or a QR code |
| catalog_node | id, shop_id, parent_id?, node_type (category/product), name, image_urls[], sort_order, is_hidden, depth, from_list_node_id?, child_kind (derived) | Categories go 1 to 5 deep; a product inside a level-5 category has depth 6. R1 to R9 enforced in the database and server. `image_urls` holds paths, not web addresses ([catalogue photos](06-security.md#catalogue-photos)) |
| product_details | node_id, brand?, unit, mrp?, selling_price?, in_stock, variant_mode (none/size/weight) | 1:1 with a product node |
| size_template | id, name, values[], owner_shop_id?, linked_shop_category_ids[] | Admin presets (no `owner_shop_id`) plus shop custom lists |
| size_variant | id, product_node_id, size_template_id, label, mrp, selling_price, in_stock, stock_count?, image_url?, sort_order | stock_count stored, no screen. `image_url` holds a path too |
| weight_config | product_node_id, unit (kg/litre), price_per_unit, mrp_per_unit?, min_qty, max_qty, step (0.25), in_stock | One per weight product |
| list_node | id, shop_category_id, parent_id?, node_type (category/product), name, image_urls[], sort_order, depth, published_at? | Ezyo's ready-made list for one kind of shop, shaped like `catalog_node` and with the same rules. Only items have `published_at`, and empty means draft. See [10-catalogue-portal.md](10-catalogue-portal.md) |
| list_item | node_id, shop_category_id, brand?, unit, variant_mode (none/size/weight), mrp?, barcode?, size_template_id?, sizes[], min_qty?, max_qty?, step? | 1:1 with an item in `list_node`. No selling price: that is up to each shop |
| waiting_item | id, shop_id, from_list_node_id, path (JSON), name, image_urls[], brand?, unit, variant_mode, size_template_id?, sizes[], min_qty?, max_qty?, step?, sort_order, created_at | An item that a shop chose from Ezyo's list and that needs a price. A full copy. Customers can't see it. With a price it becomes a product with the same id |
| item_field | id, code?, name, help_text?, field_type (text/number/choice/yes_no/date), choices[], retired_choices[], for_all_shops, show_to_customers, sort_order, archived_at? | A detail of an item that a Super Admin adds, such as the GST rate. Only Ezyo's standard fields have a `code`. Their values come in part 2 of [11-item-fields.md](11-item-fields.md) |
| item_field_category | field_id, shop_category_id | The kinds of shops a field is for, when it is not for all |
| order | id, idempotency_key (unique), shop_id, customer_id, status, items_total, delivery_fee, grand_total, payment_method, payment_method_recorded?, reject_reason?, cancel_reason?, cancelled_by?, fulfilment, delivery_address_snapshot?, created_at, accept_deadline, confirm_deadline? | `payment_method` is what the customer chose, `payment_method_recorded` what the seller took at the door. When the customer marks a pickup it is what they chose, and the seller can correct it. `fulfilment` never changes, and a pickup has no `delivery_fee` and no `delivery_address_snapshot`. Staff need a `cancel_reason` |
| order_item | id, order_id, node_id?, size_variant_id?, quantity?, ordered_weight?, actual_weight?, name_snapshot, unit_price, line_total, removed_by_seller | Snapshot at order time. `node_id` empties if the product is deleted later; the snapshot stays |
| order_event | id, order_id, from_status?, to_status, actor_id?, created_at | Status history and dashboard timings. No actor means the timeout job did it |
| staff_member | id, shop_id, user_id, role_preset, permissions{}, receives_order_alerts | Owner-managed. Tick boxes: `orders.view`, `orders.accept`, `orders.update`, `catalogue.edit`, `stock.edit`. Accept and update need view |
| subscription | shop_id, status, paid_until?, monthly_amount, owner_marked_paid_at?, confirmed_by?, payment_note? | Offline, 3-day grace |
| activity_log | id, shop_id?, actor_id?, entity, entity_id?, action, before?, after?, created_at | Written by triggers on every change. No shop for platform changes such as settings |
| device | id, user_id, fcm_token, created_at, last_seen_at | One row per phone or browser that allowed push |
| app_setting | key, value | order_accept_timeout_min = 15, customer_confirm_timeout_min = 10, ezyo_upi_id and ezyo_upi_name (where owners pay Ezyo) |

A `?` marks a column that can be empty.

**Fixed values**, stored as Postgres enums:

| Column | Values |
|---|---|
| order.status | new, awaiting_customer, accepted, preparing, out_for_delivery, delivered, ready_for_pickup, picked_up, rejected, cancelled. The database refuses the two of the other kind |
| order.fulfilment | delivery, pickup |
| order.cancelled_by | customer, staff, system (the timeout job) |
| payment methods | cash, upi |
| staff_member.role_preset | order_handler, catalogue_manager, manager |
| subscription.status | active, payment_sent (the owner tapped "Paid, notify Ezyo"), lapsed (`paid_until` is over and the owner has not said that it is paid; also a new shop that has not paid yet) |

`shop.opening_hours` holds the open periods per day in India time: `{"mon": [["09:00", "13:00"], ["16:00", "21:00"]]}`. A missing day is closed, and a closing time earlier than the opening time is after midnight.

## Access patterns

| Pattern | Frequency | Index |
|---|---|---|
| Open shops within radius of a customer pin | Every home load | shop(lat, lng); filter in SQL with straight-line distance |
| Children of a node, ordered | Every tree view | catalog_node(shop_id, parent_id, sort_order) |
| Names of everything a shop sells, to search in them | Shop page and Home, once a minute at most | catalog_node(shop_id, id). The trigram index on catalog_node(name) is for a search in the database |
| Seller's open orders | Every few seconds via Realtime | order(shop_id, status, created_at) |
| Expired orders | Every minute | order(status, accept_deadline), order(status, confirm_deadline) |
| Recently ordered for a customer in a shop | Shop page | order(customer_id, shop_id, created_at) |

## Consistency, retention and backups

- Order state changes run in one transaction with their `order_event` and `activity_log` rows. Triggers write both, so the code that changes an order must not write them itself.
- The log covers orders and their items, the catalogue with its prices and stock, size templates, shops, staff, subscriptions, shop categories and app settings. Profiles, addresses and devices are personal data and stay out of it, and so does the delivery address on an order.
- Strong consistency everywhere: one Postgres primary.
- Supabase daily backups; migrations kept as SQL files in the repo and applied in order.
- Activity log kept for the whole pilot; no export screen.
