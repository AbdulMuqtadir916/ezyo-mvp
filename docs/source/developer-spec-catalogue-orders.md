# Ezyo MVP – Developer Spec: Catalogue & Orders

Nov 23, 2026 · @abdul

## Overview & scope

The MVP lets a home business or local shop build a nested catalogue, take orders, and deliver them itself. Payment never passes through the app. Every item a seller adds is one tree node, and a single question decides its type: "Mark as category?"

**In scope:**

- Admin-owned Shop Categories
- Seller-built catalogue tree (max 5 levels)
- Size and Weight variants, with admin Size Templates
- Manage Products actions
- Manual order acceptance with timers
- Customer confirmation for modified orders
- Seller delivery settings
- Offline payment recording
- Staff accounts with roles
- Push notifications

**Out of scope for MVP:** in-app payments and refunds, delivery partners, scheduled delivery slots, the loud repeating order alarm, SMS/WhatsApp fallback, a second variant dimension (e.g. colour), size-chart measurements, and pincode-based delivery areas.

## Data model

One `catalog_node` table holds both categories and products, told apart by `node_type`. Variants hang off product nodes only.

| Entity | Key fields | Notes |
| --- | --- | --- |
| shop\_category | id, name, icon | Admin-owned (Grocery, Clothing, Meat…). |
| shop | id, owner\_user\_id, shop\_category\_id, name, opening\_hours, delivery\_radius\_km, min\_order\_value, delivery\_fee, free\_delivery\_above, accepted\_payment\_methods\[\] | Exactly ONE shop\_category per shop. |
| catalog\_node | id, shop\_id, parent\_id (null = top level), node\_type (category / product), name, image\_urls\[\], sort\_order, is\_hidden, depth | Depth 1–5 below the shop category. |
| product\_details | node\_id, brand?, mrp, selling\_price, unit, in\_stock, variant\_mode (none / size / weight) | 1:1 with a product node. Price fields are used only when variant\_mode = none. |
| size\_template | id, name, values\[\], owner (admin or shop\_id), linked\_shop\_category\_ids\[\] | Admin presets plus shop-level custom lists. |
| size\_variant | id, product\_node\_id, size\_template\_id, label, mrp, selling\_price, in\_stock, stock\_count?, image\_url?, sort\_order | One row per ticked size. stock\_count is not used in the MVP: stock is an on/off switch. |
| weight\_config | product\_node\_id, unit (kg / litre), price\_per\_unit, mrp\_per\_unit?, min\_qty, max\_qty, step (default 0.25), in\_stock | One per weight product. |
| order | id, shop\_id, customer\_id, status, items\_total, delivery\_fee, grand\_total, payment\_method\_recorded?, reject\_reason?, created\_at, accept\_deadline, confirm\_deadline? | See Orders. |
| order\_item | id, order\_id, node\_id, size\_variant\_id?, quantity (count) or ordered\_weight, actual\_weight?, unit\_price, line\_total, removed\_by\_seller | Snapshot the name and price at order time. |
| staff\_member | id, shop\_id, user\_id, role\_preset, permissions{}, receives\_order\_alerts | Owner-managed. |
| app\_setting | key, value | e.g. `order_accept_timeout_min = 15`, `customer_confirm_timeout_min = 10`. |

## Catalogue rules

The server enforces these rules on every create, move, convert and delete. The client mirrors them only for UX.

| # | Rule | Error shown to seller |
| --- | --- | --- |
| R1 | A product node has no children. | "Products can't contain items. Mark it as a category first." |
| R2 | A category's children are either all categories or all products, never mixed. The first child decides; it resets when the category is empty. | "This category holds products. Add a new sub-category elsewhere or move the products first." |
| R3 | Depth is at most 5 below the shop category. A category at depth 5 can only hold products. | "Maximum depth reached." |
| R4 | Products may sit at the top level (parent\_id = null). | — |
| R5 | Product → category is allowed only if the product has no pending orders. Variants and price are dropped after a confirm dialog. | "This product has open orders." |
| R6 | Category → product is allowed only if the category has no children. | "Empty this category first." |
| R7 | Deleting a category with children is blocked. Offer Hide instead. | "Move or delete its items, or hide the category." |
| R8 | Hiding a category hides its whole subtree from customers. Child flags are unchanged, so unhiding restores the previous state. | — |
| R9 | Move targets are: empty categories, categories that hold products (when moving a product), or categories that hold categories (when moving a category). The target must respect R2 and R3, including the moved subtree's depth. | Invalid targets are not listed. |

A category's effective type, used for R2, is a derived value: `child_kind = empty | categories | products`.

## Variants

Each product has exactly one `variant_mode`. A seller who needs two modes creates two products.

| Mode | Customer chooses | Seller sets | Stock |
| --- | --- | --- | --- |
| none | Quantity (count) | MRP, selling price, unit | In-stock toggle |
| size | One size + quantity (count) | Template, ticked sizes, price/MRP per size ("same price for all" shortcut), optional image per size | Toggle per size |
| weight | Amount from steps (min to max, in steps), e.g. 5 kg | Unit (kg / litre), price per unit, min, max, step (default 0.25) | Toggle only |

**Size Templates**

- Admin presets, each linked to one or more shop categories. Examples: Clothing – Letters (XS–XXL), Footwear UK (6–11), Kids age (2–3Y…), Packs (500g, 1kg, 5kg), Volume (500ml, 1L, 5L), Cake (½ kg, 1 kg), Free size.
- The picker shows templates linked to the shop's category first, with a "More types" list below.
- "+ Custom" lets the seller type labels. The list is saved as a shop-owned template they can reuse.
- Fixed packs (a 5 kg rice bag) are **Size**, not Weight.

**Weight pricing**

- `line_total = ordered_weight × price_per_unit`. The customer cannot type a free value.
- When accepting or packing, the seller may set `actual_weight` within ±10% of `ordered_weight`. The line and grand totals then recalculate, and the customer sees the updated amount.

**Size-chart image:** post-MVP.

## Seller screens

**Add item** (from the tree, at the current level)

1. Name.
2. Toggle "Mark as category?" It is disabled when R2 or R3 forbids one of the answers, with a hint explaining why.
3. If **category**: 1 optional image, then Save.
4. If **product**: 1–5 images, brand (optional), unit, then "Does this product come in sizes?" with \[No\] \[Sizes\] \[Sold by weight\].
   - No: MRP, selling price, in-stock toggle.
   - Sizes: pick a template, tick the sizes, then fill the price grid ("same price for all" switch, per-row price, MRP, stock toggle, optional image).
   - Weight: unit, price per unit, min, max, step.
5. Save. The new item is appended at the bottom of its level.

**Manage Products** (tree browser, breadcrumb at the top)

- Each row's actions: Edit, Hide/Unhide, Out of stock (whole product or a single size), Move, Duplicate, Delete.
- Drag to reorder within a level. The order is saved to `sort_order`.
- Move opens a tree picker showing only valid targets (R9).
- Duplicate copies the product with its variants and adds " (copy)" to the name.

**Staff** (owner only)

- Add staff by phone number and choose a preset role:
  - **Order handler:** view orders, accept and reject them, update status, receive alerts.
  - **Catalogue manager:** view and edit products, change stock.
- Per-permission checkboxes override the preset, including "Receives order alerts".
- The owner always has every permission and always receives alerts.

## Orders

The seller must accept every order by hand. Timers cancel any order that stalls, so nothing waits forever.

*Diagram: Every order ends Delivered, Rejected or Cancelled (order states · 8 states, 3 end states)*

| Event | From | To | Rule |
| --- | --- | --- | --- |
| Order placed | — | New | Blocked if the shop is closed, the customer is outside the radius, or the order is below the minimum value. Push alert goes to the owner and to staff with alerts on. |
| Seller accepts | New | Accepted | Seller may adjust weight lines within ±10% (now or while Preparing). |
| Seller rejects | New | Rejected | A reason is required: Out of stock / Shop closed / Too busy / Can't deliver to area / Other (free text). |
| No seller response | New | Cancelled | After `order_accept_timeout_min` (15, admin setting). |
| Seller removes an unavailable item | New | Awaiting customer confirmation | Totals recalculate and the customer is pushed the updated order. |
| Customer confirms | Awaiting | Accepted | — |
| Customer declines or doesn't answer | Awaiting | Cancelled | Timeout is `customer_confirm_timeout_min` (10). The seller is notified. |
| Seller updates status | Accepted → Preparing → Out for delivery → Delivered | — | When marking Delivered, the seller records the payment method (Cash / UPI). |

**Notifications (MVP):** push only, to the owner and to staff with alerts on, for: new order, customer confirmed or declined, auto-cancel. The customer gets a push on every status change. The loud repeating alarm comes after the MVP; lower `order_accept_timeout_min` back to 10 when it ships.

## Delivery & payment settings

The seller delivers every order themselves. Payment happens outside the app; the app only records how the customer paid.

| Setting | Type | Default | Effect |
| --- | --- | --- | --- |
| Opening hours | Weekly schedule | Required at setup | Ordering is blocked while the shop is closed. |
| Delivery radius | km from the shop location | Required at setup | The shop is hidden from customers outside the radius. |
| Minimum order value | ₹, optional | None | Checkout is blocked below it. |
| Delivery fee | ₹ flat, optional | 0 | Added to the grand total. |
| Free delivery above | ₹, optional | None | Fee waived when items\_total ≥ this amount. |
| Accepted payment methods | Cash, UPI (one or both) | Cash | Shown at checkout. For UPI, the seller's UPI ID / QR is displayed. |

No payment gateway, refunds or settlements are needed. Recorded payment methods are used only for the seller's own reports.

## Customer side & acceptance criteria

Customers browse a shop's tree, which can be up to 5 levels deep, so the shop page always offers search and "Recently ordered".

**Customer behaviour**

- Hidden nodes and their subtrees are never returned to customers.
- Out-of-stock products and sizes are shown greyed out and can't be added to the cart.
- Size product: pick a size chip, then a quantity stepper.
- Weight product: a step picker (e.g. 0.5, 0.75, 1 kg…) bounded by the min and max, with the live line price shown.
- For an order awaiting confirmation, show a diff of the removed items and the new total, with Confirm / Cancel buttons and a countdown.

**Acceptance criteria**

- [ ] Creating a child in a category that holds products as a category (or the reverse) is refused by the API (R2).
- [ ] Creating a node at depth 6 is refused (R3).
- [ ] Converting a product with an open order to a category is refused (R5).
- [ ] Deleting a non-empty category is refused, and Hide removes the whole subtree from customer APIs (R7, R8).
- [ ] The Move picker lists only valid targets, including subtree depth (R9).
- [ ] A Size product's price grid supports "same price for all" plus per-row overrides.
- [ ] A custom size list is saved and appears in the template picker for other products in that shop.
- [ ] A Weight order line rejects quantities off-step or outside min/max.
- [ ] Seller weight adjustment is limited to ±10% and recalculates the totals.
- [ ] A New order auto-cancels at 15 min (configurable). Awaiting confirmation auto-cancels at 10 min.
- [ ] Rejecting without a reason is refused.
- [ ] Order alerts go to the owner and to staff with alerts on, and to no one else.
- [ ] Staff without a permission get a 403 on the matching API.
- [ ] Checkout is blocked when the shop is closed, the customer is outside the radius, or the order is below the minimum value.
- [ ] The delivery fee is waived at or above the free-delivery threshold.
- [ ] Marking an order Delivered requires a recorded payment method.

## Post-MVP backlog

| Item | Why it waits |
| --- | --- |
| Loud repeating order alarm (then lower the accept timeout to 10 min) | Push is enough to launch. |
| SMS / WhatsApp fallback alert | Depends on the alarm and on cost. |
| Size × Colour (second variant dimension) | One dimension covers launch shops. |
| Size-chart image or measurements | Nice-to-have for clothing. |
| Delivery time slots | MVP is ASAP only. |
| Pincode / locality delivery areas | Radius is simpler. |
| In-app payments, refunds, settlements | Payment stays offline for now. |
| Delivery partners | Sellers deliver themselves. |
