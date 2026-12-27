# Ezyo MVP — Complete Plan (context for Claude)

You are helping build **Ezyo**, a marketplace app where home businesses and local shops list products, receive orders, and deliver them themselves. This file holds every product decision for the MVP. Treat it as the source of truth. If a request conflicts with it, point out the conflict before you change anything.

---

## 1. Glossary

| Term | Meaning |
|---|---|
| Shop Category | Top-level type of shop (Grocery, Clothing, Meat…). Owned by the platform admin. |
| Shop | One seller's store. Belongs to **exactly one** Shop Category. |
| Node | Any item in a shop's catalogue tree: either a **category** or a **product**. |
| Category | A node that holds other nodes. |
| Product | A leaf node that can be ordered. |
| Variant mode | How a product is bought: `none`, `size`, or `weight`. |
| Size Template | A reusable list of size labels (S/M/L, UK 6–11, 500g/1kg packs…). |
| Owner | The shop's main account. Has every permission. |
| Staff | Extra accounts the owner adds, with role presets and per-permission overrides. |

---

## 2. Roles

- **Admin (platform):** manages Shop Categories, admin Size Templates and app settings (timeouts).
- **Owner (seller):** builds the catalogue, manages orders, delivery settings and staff.
- **Staff:** acts within the permissions the owner grants.
- **Customer:** browses, orders, confirms modified orders, and pays offline.

---

## 3. Catalogue — the core formula

When a seller adds an item, they answer **"Mark as category?"**

- **Yes → Category:** name (required), 1 image (optional).
- **No → Product:** name, 1–5 images, brand (optional), unit, MRP, selling price, in-stock toggle, and variant mode.

### Rules (enforce on the server)

1. **R1:** A product never has children.
2. **R2:** A category holds **either** sub-categories **or** products, never both. The first child decides, and the category resets when it becomes empty. Derived field: `child_kind = empty | categories | products`.
3. **R3:** Depth is at most **5 levels** below the Shop Category. A level-5 category can hold only products.
4. **R4:** Products may sit at the top level (directly under the Shop Category).
5. **R5:** Product → category is allowed only if the product has **no pending orders**. Variants and price are dropped after a confirm dialog.
6. **R6:** Category → product is allowed only if the category has **no children**.
7. **R7:** A category with children **cannot be deleted**. Offer **Hide** instead.
8. **R8:** Hiding a category hides its whole subtree from customers. Child flags are untouched, so unhiding restores the previous state.
9. **R9:** "Move" lists only valid targets: they must satisfy R2 and R3, counting the depth of the moved subtree.

Because trees can be 5 levels deep, the customer shop page must have **search** and **Recently ordered**.

---

## 4. Variants — one mode per product

| Mode | Customer chooses | Seller sets | Stock |
|---|---|---|---|
| `none` | Quantity (count) | MRP, selling price, unit | In-stock toggle |
| `size` | One size + quantity (count) | Template, ticked sizes, price and MRP per size ("same price for all" shortcut), optional image per size | Toggle per size + optional count |
| `weight` | Amount from fixed steps between min and max | Unit (kg / litre), price per unit, min, max, step (default 0.25) | Toggle only |

A seller who needs two modes for the same item (e.g. fixed packs *and* custom weight) creates **two products**.

### Size Templates

- Admin presets are linked to Shop Categories. Examples: Clothing–Letters (XS–XXL), Footwear UK (6–11), Kids age (2–3Y…), Packs (500g, 1kg, 5kg), Volume (500ml, 1L, 5L), Cake (½ kg, 1 kg), Free size.
- The picker shows templates linked to the shop's category first, with **More types** below.
- **+ Custom** lets the seller type labels. The list is saved as a **shop-owned template** they can reuse.
- **Fixed packs are Size, not Weight.** A 5 kg rice bag is a size; "5 kg of meat cut to order" is weight.
- Seller flow:
  1. Choose whether the product has sizes.
  2. Pick a template.
  3. Tick the sizes.
  4. Fill the auto-built price grid.

### Weight pricing

- `line_total = ordered_weight × price_per_unit`. The customer picks from steps and never types a free value.
- While accepting or packing, the seller may set `actual_weight` within **±10%** of the ordered weight. The totals recalculate and the customer sees the new amount. This works because payment is offline.

---

## 5. Seller — Manage Products

- Tree browser with a breadcrumb trail.
- Per-item actions: **Edit, Hide/Unhide, Out of stock** (whole product or one size), **Move** (valid targets only), **Duplicate** (copies variants, adds " (copy)"), **Delete**.
- Drag to reorder within a level. New items are added at the bottom.

---

## 6. Orders

### Payment

- **No payment goes through the app**: no gateway, refunds or settlements.
- The seller chooses the accepted methods: **Cash**, **UPI direct to the seller** (show their UPI ID / QR), or both.
- The seller records the method used when marking the order **Delivered**.

### Delivery

- Done by the **seller**. Delivery partners were added to the MVP on 26 Dec 2026 and are being planned in issue #86.
- Settings:
  - delivery **radius (km)** — customers outside it don't see the shop
  - optional **minimum order value**
  - optional **flat delivery fee**
  - optional **free delivery above ₹X**
- **Orders are ASAP only.** Ordering is blocked outside the shop's opening hours.

### States

```
New ──accepts──────────────▶ Accepted → Preparing → Out for delivery → Delivered (payment recorded)
New ──item removed─────────▶ Awaiting customer confirmation ──confirms──▶ Accepted
Awaiting ──declines / no reply 10 min──▶ Cancelled
New ──rejects + reason─────▶ Rejected
New ──no seller reply 15 min──▶ Cancelled
```

- **Accepting is manual.** Auto-accept doesn't exist.
- **Seller timeout:** `order_accept_timeout_min` = **15** (an admin setting). Lower it to 10 once the loud alarm ships.
- **Rejecting requires a reason:** Out of stock / Shop closed / Too busy / Can't deliver to area / Other (free text).
- **Unavailable item:** the seller removes it and the totals update. The **customer must confirm** within `customer_confirm_timeout_min` = **10**. A decline or no answer means Cancelled, and the seller is notified.
- Snapshot the item name and price on order lines when the order is placed.

### Notifications (MVP)

- **Push only.**
- Seller side: goes to the owner plus staff with "Receives order alerts" on. Events: new order, customer confirmed or declined, auto-cancel.
- Customer side: every status change.
- Post-MVP: a loud repeating alarm until the order is opened.

---

## 7. Staff

- The owner adds staff and picks a preset role:
  - **Order handler:** view orders, accept and reject them, update status, receive alerts.
  - **Catalogue manager:** view and edit products, change stock.
- The owner can tick or untick individual permissions, including **Receives order alerts**.
- The API returns 403 when a staff member lacks the permission.

---

## 8. Suggested data model

```
shop_category(id, name, icon)
shop(id, owner_user_id, shop_category_id, name, opening_hours, delivery_radius_km,
     min_order_value?, delivery_fee, free_delivery_above?, accepted_payment_methods[])
catalog_node(id, shop_id, parent_id?, node_type[category|product], name, image_urls[],
             sort_order, is_hidden, depth)
product_details(node_id, brand?, unit, mrp?, selling_price?, in_stock, variant_mode[none|size|weight])
size_template(id, name, values[], owner[admin|shop_id], linked_shop_category_ids[])
size_variant(id, product_node_id, size_template_id, label, mrp, selling_price,
             in_stock, stock_count?, image_url?, sort_order)
weight_config(product_node_id, unit[kg|litre], price_per_unit, mrp_per_unit?,
              min_qty, max_qty, step=0.25, in_stock)
order(id, shop_id, customer_id, status, items_total, delivery_fee, grand_total,
      payment_method_recorded?, reject_reason?, created_at, accept_deadline, confirm_deadline?)
order_item(id, order_id, node_id, size_variant_id?, quantity?, ordered_weight?, actual_weight?,
           name_snapshot, unit_price, line_total, removed_by_seller)
staff_member(id, shop_id, user_id, role_preset, permissions{}, receives_order_alerts)
app_setting(key, value)   -- order_accept_timeout_min=15, customer_confirm_timeout_min=10
```

---

## 9. Out of scope for MVP (don't build unless asked)

- Loud alarm
- SMS/WhatsApp fallback
- Size × Colour
- Size-chart measurements
- Delivery slots
- Pincode delivery areas
- In-app payments, refunds and settlements
- One shop belonging to several Shop Categories

---

## 10. Why the key decisions were made (keep these intact)

| Decision | Reason |
|---|---|
| One tree, one "Mark as category?" question | A single recursive rule instead of separate category/product flows. |
| R2 (no mixing) | Keeps customer browsing clean and makes the formula unambiguous. |
| Depth 5 + search | The owner wanted flexibility. Search keeps deep trees usable. |
| One variant mode per product | Stops sellers abusing categories to group sizes. Keeps pricing logic simple. |
| Size Templates | Sellers tick boxes instead of inventing size systems. |
| Weight steps, ±10% adjustment | A butcher can't cut 2.37 kg exactly. Offline payment makes adjustment free. |
| Customer confirms changed orders | The customer stays in control of what they receive. |
| 15-min accept timeout | Push alone can be missed. Drop to 10 when the alarm ships. |
| Block delete, offer Hide | Prevents accidental loss of whole branches. |
