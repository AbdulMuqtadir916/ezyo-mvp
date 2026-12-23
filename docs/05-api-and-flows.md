# 05. API and flows

Source: studio step 7, the [developer spec](source/developer-spec-catalogue-orders.md). Server actions and route handlers in Next.js; every call runs with the user's Supabase JWT so row-level security applies. Staff missing a permission get **403**.

## API surface

| Method | Path or action | Purpose | Auth | Idempotent |
|---|---|---|---|---|
| POST | `auth/session` | Add the `role: authenticated` claim to a new Firebase user, so Supabase accepts their token. The browser then calls `ensure_profile(shop_code)` | Firebase token | Yes |
| POST | `nearby_shops(lat, lng)` | Shops that deliver to this place, with a paid subscription and something to buy. Open ones first, closed ones marked. Database function | Customer | n/a |
| POST | `visible_nodes(shop_id)` | What customers can see in a shop, never a hidden node or anything below one, not even for its own staff. Filter by `parent_id` for one level, or by name to search products at any depth. Database function | Any | n/a |
| GET | `shops/:id/recent` | Recently ordered | Customer | n/a |
| POST | `nodes` | Add category or product (R1 to R4) | catalogue.edit | No (client key) |
| PATCH | `nodes/:id` | Edit, hide, stock, convert (R5, R6, R8) | catalogue.edit / stock.edit | Yes |
| POST | `nodes/:id/move` | Move to a valid target (R9) | catalogue.edit | Yes |
| GET | `nodes/:id/move-targets` | Valid targets only | catalogue.edit | n/a |
| POST | `nodes/:id/duplicate` | Copy with variants, " (copy)" | catalogue.edit | No |
| DELETE | `nodes/:id` | Refused if category has children (R7) | catalogue.edit | Yes |
| POST | `nodes/reorder` | Save sort_order in a level | catalogue.edit | Yes |
| GET/POST | `size-templates` | List (category-linked first) and add custom | catalogue.edit | No |
| POST | `orders` | Checkout: hours, radius, minimum, steps, snapshots | Customer | Yes (idempotency key) |
| POST | `orders/:id/accept` | Accept, optional actual weights (±10%) | orders.accept | Yes |
| POST | `orders/:id/reject` | Reject with reason | orders.accept | Yes |
| POST | `orders/:id/remove-items` | Remove lines → Awaiting customer | orders.accept | Yes |
| POST | `orders/:id/confirm` · `decline` | Customer answers changed order | Customer (own) | Yes |
| POST | `orders/:id/status` | Preparing, Out for delivery, Delivered (+payment method) | orders.update | Yes |
| POST | `orders/:id/cancel` | Staff after accept (reason) or customer while New | orders.update / customer | Yes |
| CRUD | `shop/settings`, `shop/staff` | Delivery settings, staff presets and tick boxes | Owner | Yes |
| POST | `subscription/mark-paid` · `confirm` | Owner notifies; Super Admin confirms (+1 month) | Owner / Super Admin | Yes |
| CRUD | `admin/shops`, `admin/shop-categories`, `admin/size-templates`, `admin/settings` | Platform admin | Super Admin | Yes |
| GET | `activity-log?shop&actor&type` | View-only log | Owner (own shop) / Super Admin | n/a |
| EVENT | push `order.*` | New order, confirmed, declined, auto-cancel, status changes | Firebase | n/a |
| WEBHOOK | `hooks/order-cancelled` | Called by the database after an auto-cancel; sends the push to both sides | Shared secret header | Yes (one push per order_event id) |
| CRON | `cancel_expired_orders()` | Every minute | Database | Yes |

## Order state machine

```mermaid
stateDiagram-v2
  [*] --> New: customer places order
  New --> Accepted: seller accepts
  New --> Rejected: seller rejects + reason
  New --> AwaitingCustomer: seller removes items
  New --> Cancelled: no seller reply 15 min / customer cancels
  AwaitingCustomer --> Accepted: customer confirms
  AwaitingCustomer --> Cancelled: declines / no reply 10 min
  Accepted --> Preparing
  Accepted --> OutForDelivery: preparing skipped
  Preparing --> OutForDelivery
  Accepted --> Cancelled: staff cancel + reason
  Preparing --> Cancelled: staff cancel + reason
  OutForDelivery --> Delivered: payment method recorded
  Delivered --> [*]
  Rejected --> [*]
  Cancelled --> [*]
```

## Place and change an order

```mermaid
sequenceDiagram
  actor C as Customer
  participant App as Next.js
  participant DB as Postgres
  participant FCM as Firebase push
  actor S as Seller
  C->>App: checkout(cart, address, payment method, idempotency key)
  App->>DB: validate hours, radius, minimum, steps
  alt invalid
    App-->>C: blocked with reason
  else valid
    App->>DB: insert order (New, accept_deadline) + items with snapshots
    App->>FCM: notify owner + staff with alerts on
    FCM-->>S: push + sound
    S->>App: remove unavailable item (also mark out of stock)
    App->>DB: status AwaitingCustomer, totals, confirm_deadline
    App->>FCM: notify customer
    C->>App: confirm
    App->>DB: status Accepted
    App->>FCM: notify seller
  end
  Note over DB: pg_cron cancels New after 15 min and Awaiting after 10 min
  DB->>App: webhook when an order is auto-cancelled
  App->>FCM: notify customer and seller
```

## Catalogue classes

```mermaid
classDiagram
  class CatalogNode {
    id
    parentId
    nodeType: category|product
    depth
    childKind: empty|categories|products
    isHidden
    sortOrder
  }
  class ProductDetails {
    variantMode: none|size|weight
    unit
    mrp
    sellingPrice
    inStock
  }
  class SizeVariant { label mrp sellingPrice inStock }
  class WeightConfig { unit pricePerUnit minQty maxQty step }
  class TreeRules {
    canAddChild(parent, type)
    validMoveTargets(node)
    canConvert(node)
    canDelete(node)
  }
  CatalogNode "1" --> "0..1" ProductDetails
  ProductDetails "1" --> "*" SizeVariant
  ProductDetails "1" --> "0..1" WeightConfig
  TreeRules ..> CatalogNode
```

## Errors, retries and timeouts

- Rule violations return 422 with the seller-facing message from the spec (R1 to R9 table).
- Permission failures return 403; RLS returns no rows, never another shop's data.
- Checkout uses an idempotency key so a double tap creates one order.
- Push sends retry twice with backoff; a failed push never blocks a state change.
