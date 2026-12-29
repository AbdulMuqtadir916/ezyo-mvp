# 05. API and flows

Source: studio step 7, the [developer spec](source/developer-spec-catalogue-orders.md). Server actions and route handlers in Next.js; every call runs with the user's Supabase JWT so row-level security applies. Without a login it runs as the database role `anon`, which can only do what is marked "Anyone" here, see [Security](06-security.md#without-signing-in). Staff missing a permission get **403**.

## API surface

| Method | Path or action | Purpose | Auth | Idempotent |
|---|---|---|---|---|
| POST | `auth/session` | Add the `role: authenticated` claim to a new Firebase user, so Supabase accepts their token. The browser then calls `ensure_profile(shop_code)` | Firebase token | Yes |
| POST | `nearby_shops(lat, lng)` | Shops that deliver to this place, with a paid subscription and something to buy. Open ones first, closed ones marked. Database function | Anyone | n/a |
| POST | `quote_cart(shop_id, lat, lng, cart)` | What a cart costs at a place on the map, and what blocks it. See [Prices of a cart](#prices-of-a-cart). Database function | Anyone | n/a |
| POST | `quote_order(shop_id, address_id, cart, fulfilment?)` | The same for a saved address, as a delivery or a pickup, with how the shop gets paid and where it is. Database function | Customer | n/a |
| GET | `catalog_node?parent_id` | Children of a node. Customer pages filter on `is_visible`, see [Reading the tree](#catalogue-functions) | Anyone | n/a |
| GET | `catalog_node?shop_id` | Product search. The browser loads the names, brands and categories of everything a shop sells, keeps them for a minute and searches in them, see `src/lib/customer/search.ts`. It finds products at any depth that have every word in their name, their brand or the name of a category they are in. When there are none, it shows what is similar, see `src/lib/customer/similar.ts`. On Home the same finds shops, by their name, their kind, a product or a category, and a tapped category finds the shops that sell something in it. Searching in the database would check every item of every shop again for each word. With many more shops than in the pilot it needs a function of its own there | Anyone | n/a |
| GET | `order?customer_id&shop_id` | Recently ordered: the products of the person's last 20 orders from the shop, each once, latest first, at most 10. Filtered on `is_visible`, and the page leaves out what is out of stock | Customer (own) | n/a |
| POST | `nodes` | Add category or product (R1 to R4) | catalogue.edit | No (client key) |
| PATCH | `nodes/:id` | Edit, hide, stock, convert (R5, R6, R8) | catalogue.edit / stock.edit | Yes |
| POST | `nodes/:id/move` | Move to a valid target (R9) | catalogue.edit | Yes |
| GET | `nodes/:id/move-targets` | Valid targets only | catalogue.edit | n/a |
| DELETE | `nodes/:id` | Refused if category has children (R7) | catalogue.edit | Yes |
| POST | `nodes/reorder` | Save sort_order in a level | catalogue.edit | Yes |
| GET/POST | `size_template` | List (category-linked first) and add custom. The app reads and writes the table directly | Read Ezyo's lists: everyone logged in. Read or add the shop's own: catalogue.edit | Yes (client id) |
| POST | `place_order(idempotency_key, shop_id, address_id, cart, payment_method, seen_total, fulfilment?)` | Checkout: hours, radius, minimum, steps, stock, snapshots. See [Placing an order](#placing-an-order). Database function | Customer | Yes (idempotency key) |
| POST | `orders/:id/accept` | Accept, optional actual weights (±10%) | orders.accept | Yes |
| POST | `orders/:id/reject` | Reject with reason | orders.accept | Yes |
| POST | `orders/:id/remove-items` | Remove lines → Awaiting customer | orders.accept | Yes |
| POST | `orders/:id/confirm` · `decline` | Customer answers changed order | Customer (own) | Yes |
| POST | `orders/:id/status` | Preparing, then Out for delivery and Delivered, or Ready for pickup and Picked up (+payment method) | orders.update | Yes |
| POST | `orders/:id/pick-up` | Customer has collected the order | Customer (own) | Yes |
| POST | `orders/:id/cancel` | Staff after accept (reason) or customer while New | orders.update / customer | Yes |
| POST | `/api/riders/price` | What a rider costs for an order now, at every delivery partner that is on. See [Riders](#riders-of-a-delivery-partner). Route handler | orders.update | n/a |
| POST | `/api/riders` | Books a rider of one partner, for at most the price on the screen. Route handler | orders.update | A second one is refused while one is booked |
| POST | `cancel_rider(order_id)` | Cancels the rider, until they have the goods. Database function | orders.update | Yes |
| CRUD | `shop/settings`, `shop/staff` | Delivery settings, staff presets and tick boxes. Staff are added with `add_staff`, see [Security](06-security.md#who-can-read-and-change-what). The app reads, changes and removes rows of `staff_member` directly | Owner | Yes |
| POST | `subscription/mark-paid` · `confirm` | Owner notifies with `mark_subscription_paid`, see [Subscription](#subscription); Super Admin confirms with `confirm_payment` (+1 month) | Owner / Super Admin | Yes |
| CRUD | `admin/shops`, `admin/shop-categories`, `admin/size-templates`, `admin/settings` | Platform admin, see [Super Admin](#super-admin) | Super Admin | Yes |
| GET | `/api/admin/riders` | The delivery partners, who pays their riders, and whether the server has a login for them. Route handler | Super Admin | n/a |
| GET | `activity-log?shop&actor&type` | View-only log: `read_activity` and `activity_people`, see [Activity log and dashboard](#activity-log-and-dashboard) | Owner (own shop) / Super Admin | n/a |
| GET | `shop_numbers(shop_id)` | Dashboard of a shop, for today and this week. Database function | Owner (own shop) / Super Admin | n/a |
| EVENT | push `order.*` | New order, confirmed, declined, auto-cancel, status changes | Firebase | n/a |
| WEBHOOK | `hooks/order-event` | Called by the database after every `order_event`; sends the push to the side that did not make the change, or to both after an auto-cancel | Shared secret header | Yes (one push per order_event id) |
| WEBHOOK | `hooks/borzo` · `hooks/quick` | A delivery partner calls it when a booking changes. The app then asks the partner how the ride is doing | Signature of the message, or a secret header | Yes |
| WEBHOOK | `hooks/rides` | Called by the database every minute while a ride is open, and at once when one has to be cancelled. The app asks the partner about all open rides | Shared secret header | Yes |
| CRON | `cancel_expired_orders()` | Every minute. Cancels orders that nobody answered in time | Database | Yes |
| CRON | `check-rides` · `forget-riders` | Every minute: calls `hooks/rides` when a ride is open. Every night: deletes names and phone numbers of riders after 30 days | Database | Yes |
| CRON | `end_subscriptions()` | Just after midnight in India. An `active` subscription whose paid time is over becomes `lapsed` | Database | Yes |

### Catalogue functions

The rows for `nodes` are database functions. Call them with `supabase.rpc()` as the logged-in user. They need `catalogue.edit`, except `set_stock`, which needs `stock.edit`. [ADR-019](decisions/ADR-019-rules-in-database-functions.md) says why they live in the database.

| Row above | Function (`?` can be left out) |
|---|---|
| POST `nodes` | `add_category(shop_id, parent_id, name, image_url?, new_id?)` and `add_product(shop_id, parent_id, name, unit?, selling_price?, mrp?, brand?, image_urls?, in_stock?, size_template_id?, sizes?, weight?, new_id?)` |
| PATCH `nodes/:id` | `edit_category(node_id, name, image_url?)`, `edit_product(node_id, name, unit?, selling_price?, mrp?, brand?, image_urls?, size_template_id?, sizes?, weight?)`, `set_stock(node_id, in_stock, size_id?)`, `set_hidden(node_id, hidden)`, `convert_to_category(node_id)` and `convert_to_product(node_id, unit, selling_price, mrp?, brand?, in_stock?)` |
| POST `nodes/:id/move` | `move_node(node_id, new_parent_id)` |
| GET `nodes/:id/move-targets` | `move_targets(node_id)` returns `id` and `path`, the category names from the top |
| DELETE `nodes/:id` | `delete_node(node_id)` |
| POST `nodes/reorder` | `reorder_level(shop_id, parent_id, node_ids)`, with the ids of the whole level from top to bottom |

- A `parent_id` of null is the top level. In `move_targets`, the row with no `id` is the top level.
- `new_id` is the client key. Make a UUID when the form opens and send it along: a double tap then returns the first item instead of adding a second one. It returns the first item unchanged even when the details differ, so after a try without an answer, look whether the item exists before you send changes.
- `add_product` takes one of these, and saves the product with its prices in one go:
  - **One price:** `unit` and `selling_price`.
  - **Sizes:** `unit`, `size_template_id` and `sizes`, in the order to show them: `[{"label": "M", "selling_price": 29900, "mrp": 34900, "in_stock": true, "image_url": "<shop_id>/<file name>"}]`. Only `label` and `selling_price` are needed. The labels have to be on that size list. A size without an MRP gets its selling price as MRP.
  - **Weight:** `weight`: `{"unit": "kg", "price_per_unit": 4000, "mrp_per_unit": 5000, "min_qty": 0.5, "max_qty": 5, "step": 0.25}`. `mrp_per_unit` and `step` can be left out; the step is then 0.25. The unit is `kg` or `litre`, and is also the unit of the product.
- Size lists have no function. Ezyo's lists have no `owner_shop_id`. "+ Custom" adds one with the shop in it, and every product of that shop can use it. Make its `id` when the form opens and send it with an upsert: a second try then changes the list instead of adding another one.
- `image_url` and `image_urls` take the path of a photo in the `catalogue-images` bucket, never a web address ([catalogue photos](06-security.md#catalogue-photos)).
- `edit_category` and `edit_product` take the whole form: what you leave out is emptied. Saving a product as a category converts it, and the other way round.
- An edit leaves the stock alone, so a form that was open for a while cannot undo a stock change. A size keeps its row, and with it its stock, as long as its label stays. `in_stock` only counts for a size that is new.
- `set_stock` switches a product, or one of its sizes. Each keeps its own switch: a product that is back in stock still has the sizes that ran out.
- `reorder_level` puts items that are not in the list, because someone just added them, below it. It skips items that are gone.
- Duplicate has no function. The app opens the Add item form, filled in with the product and with " (copy)" after its name. Nothing is saved until the seller taps Add product.

**Reading the tree.** Read `catalog_node` directly. The database leaves hidden items out for customers. Shop staff do receive the hidden items of their own shop, so customer pages must also filter on `is_visible`. `is_visible` and `child_kind` come back like columns when you name them: `select('*, child_kind, is_visible')`. Without a login only shops with a paid subscription come back. People who are logged in also get the items of a shop whose subscription ran out, because their past orders can hold them.

**Where the spec leaves a gap:**

- The top level may hold categories and products side by side. R2 applies inside a category.
- There can be five levels of categories, and the fifth can hold products. A sixth level of categories is refused.
- Converting an item checks R2 and R3 for the place it is in. A product with other products beside it cannot become a category.
- Adding a product to a category that holds sub-categories answers "This category holds sub-categories. Add the product inside one of them."
- A product in an open order cannot be deleted: "This product has open orders." Lines the seller removed do not count. Finished orders keep their copy of the name and price.
- A product in an open order can still get another name, price, photo or stock. Until the order is finished, the size that was ordered cannot be removed, and the product cannot switch between one price, sizes and weight.
- Converting a product to a category keeps its first photo only.

## Prices of a cart

The browser keeps what the customer picked, never a price. `quote_order` works out the rest from the database, for one of the customer's own addresses. `quote_cart` does the same for a place that is not saved, also without a login. It leaves out how the shop gets paid (`accepted_payment_methods`, `upi_id` and `upi_qr_url`) and where it is (`shop_address`, `shop_lat` and `shop_lng`), and answers 404 for a shop without a paid subscription.

- `cart` is `[{"product_id": "...", "size_id": null, "amount": 0.75, "variant_mode": "weight"}]`. `amount` is a count from 1 to 99, or a weight on one of the steps of the product. `variant_mode` is how the product was sold when it was picked: when the shop sells it another way now, the line gets the problem `amount`.
- Each line comes back with its name, unit price and `line_total`, or with a `problem`: `gone`, `out_of_stock` or `amount`. A line with a problem is not in the total.
- `delivery_fee` is 0 when `items_total` is at least `free_delivery_above`. The minimum order value counts the items without the fee.
- `fulfilment` is `delivery` or `pickup`, and `delivery` when it is left out. A pickup has a `delivery_fee` of 0. The radius and the minimum order count for it too.
- `blocked_by` is the first reason why the cart cannot be ordered: `address` (outside the radius, or the shop's subscription ran out), `closed`, `items` or `minimum`. It is null when it can be.

### From looking around to the order

- Before the login nothing is saved on the server. The chosen place and the carts stay on the phone, and are still there after the login.
- Checkout needs a login and a saved address. The app asks for what is missing and then goes on to the checkout of that shop: `/login?order=<shop id>`, then `/address/new?order=<shop id>`, which starts at the chosen place with the street filled in.
- The nearest saved address within 100 m of the chosen place is used instead, so that nobody types it twice. Choosing or saving an address replaces the place.

### Placing an order

`place_order` checks all of this again, and saves the order with its lines and copies of the names, prices and address. It answers `{"id": "...", "is_new": true}`.

- Keep the `idempotency_key` until there is an answer. The same key gives the first order back with `is_new` false, also when the cart is different by then, so tell the customer that later changes are not in it.
- `seen_total` is the total on the screen. It is never used as a price. When the shop changed a price in the meantime, the order is refused, so that nobody orders for an amount they did not see.
- A 422 has the reason in `details`: one of `blocked_by`, or `payment` or `total`. Nothing is saved then.
- `delivery_address_snapshot` has `label`, `address`, `landmark`, `lat` and `lng`. It is empty for a pickup: the address only counts for the radius, and the shop does not get it.
- Checkout asks for a name when `profiles.name` is empty and saves it there. The function does not check it.

### Delivery settings

The owner's app updates the row of the shop directly, all settings in one go. `quote_order` and `place_order` read them each time, so a change counts from the next checkout. Orders that are placed already stay as they are.

- `opening_hours` is `{"mon": [["09:00", "13:00"], ["16:00", "21:00"]]}` in India time. A day that is missing is closed. A closing time before the opening time is after midnight.
- `upi_qr_url` is a path in the `catalogue-images` bucket: `<shop_id>/upi/<file name>`.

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
  Accepted --> ReadyForPickup: pickup, preparing skipped
  Preparing --> ReadyForPickup: pickup
  ReadyForPickup --> PickedUp: customer or staff
  ReadyForPickup --> Cancelled: staff cancel + reason
  OutForDelivery --> Cancelled: a rider brought it back, staff cancel + reason
  PickedUp --> [*]
  Delivered --> [*]
  Rejected --> [*]
  Cancelled --> [*]
```

### Order functions

These rows are database functions as well. Each one holds the order, checks the permission and the state, and saves everything in one go. Triggers write the `order_event` and the activity log.

| Row above | Function (`?` can be left out) |
|---|---|
| POST `orders/:id/accept` | `accept_order(order_id, weights?)`, and `set_weights(order_id, weights)` while the order is Accepted or Preparing |
| POST `orders/:id/reject` | `reject_order(order_id, reason)` |
| POST `orders/:id/remove-items` | `remove_items(order_id, item_ids, also_out_of_stock?, weights?)` |
| POST `orders/:id/status` | `set_order_status(order_id, status, payment_method?)` |
| POST `orders/:id/pick-up` | `pick_up_my_order(order_id)`, while the order is Ready for pickup |
| POST `orders/:id/cancel`, for staff | `cancel_order(order_id, reason)` |
| POST `orders/:id/confirm` | `confirm_order(order_id)` |
| POST `orders/:id/decline`, and `cancel` for the customer | `cancel_my_order(order_id)`, while the order is New or Awaiting customer |

- `weights` is what the scale said, by the id of the line: `{"<order_item id>": 1.05}`. Only lines sold by weight can have one. It is kept in whole grams or millilitres, and gives the line its new price.
- **The delivery fee stays as it was at checkout** when an order changes, also when the total passes `free_delivery_above`. A changed order may be below the minimum order value.
- `remove_items` takes whole lines out of a New order. With `also_out_of_stock` those products, or only those sizes, are out of stock from then on; that needs `stock.edit` too. Taking out every line is refused: the shop rejects the order instead.
- `set_order_status` needs `payment_method` for Delivered and Picked up: what the customer paid with. It is kept next to what they chose at checkout.
- Out for delivery and Delivered are only for a delivery, Ready for pickup and Picked up only for a pickup.
- When the customer marks the pickup, what they chose at checkout counts as what they paid with. The shop can correct it by calling `set_order_status` with Picked up again. That is not a new step, so nobody gets another alert.
- An order that nobody collects is still in the shop, so staff can cancel it while it is Ready for pickup. An order that a rider brought back is in the shop again, so staff can cancel it too, although it is Out for delivery. No other order can be cancelled then.
- The same answer twice is fine, for example after a try that got no answer. Another answer is refused with a sentence such as "This order was cancelled." It is also another answer when the weights differ, or when `remove_items` finds a stock that does not match `also_out_of_stock`.
- A 422 has `status`, `weight`, `reason`, `items` or `payment` in `details`.
- `accept_deadline` and `confirm_deadline` are worked out from `app_setting` when their time starts, so a changed setting does not move a time that is already running. An order past its deadline is cancelled within a minute, with `cancelled_by` set to `system`. Until then the shop can still answer a new one.

**Live updates.** Every new or changed order sends the event `changed` to the private channels `orders:<shop_id>`, for the shop, and `customer:<profile_id>`, for the customer. It has no details: the screen loads the orders again, so the access rules apply. The live connection can be down without telling, so the screen also looks every minute, and when the phone wakes up.

### Riders of a delivery partner

A shop can deliver an order itself, or book a rider of a delivery partner. [ADR-027](decisions/ADR-027-riders-of-several-partners.md) says why it works like this.

![Five screens: the shop books a rider and follows them, the customer sees who comes, the Super Admin switches partners on, and the shop picks between two partners](pictures/riders.png)

**Partners.** The app treats them all alike. `src/lib/riders/partner.ts` says what one has to do: name a price, book, find a booking, follow rides, cancel, and read a message. `src/lib/riders/partners.ts` lists them. A new one needs its own file, a line in that list, and a migration that adds its switch to `app_setting` and `private.rider_partners()`.

| Partner | Who pays the rider | Tried so far |
|---|---|---|
| Borzo | The shop, in cash at the pick-up | On Borzo's server for tests |
| Shiprocket Quick | The customer, at the door | Only with a stand-in. It has no server for tests, and every booking sends a real rider |

**Who can book.** The Super Admin switches on a partner (`riders_borzo`, `riders_quick`) and a shop (`shop.can_book_riders`). Everything is off at first, and a partner without a login on the server can't be switched on. The order has to be a delivery that is Accepted or Preparing, paid by UPI, with all its weights: riders do not take the money for a shop, and before the weights the customer does not know the total.

**Who pays whom.** Ezyo pays for no ride and never holds the money.

| The customer chose | Who brings it | The customer pays | Who pays the rider |
|---|---|---|---|
| Cash | The shop | The total to the shop, in cash at the door | No partner rider |
| UPI | The shop | The total to the shop, by UPI | No partner rider |
| UPI | Borzo | The total to the shop, by UPI, before the shop books | The shop, in cash at the pick-up. It keeps its delivery fee for that |
| UPI | Shiprocket Quick | The items to the shop, by UPI, before the shop books | The customer, at the door. The shop's delivery fee comes off the total |
| Self pickup | Nobody | The items to the shop | No partner rider |

- The app shows the price first. When it has gone up by the time the shop books, nothing is booked and the shop sees the new one.
- Before booking, the seller says that the customer has paid, with the amount on the screen. When that is not what the order costs any more, nothing is booked.
- When the customer pays the rider, the shop has to ask them first. When no rider brings the order in the end, the shop's delivery fee goes back on the total, because the shop goes itself, and the customer sees what is left to pay.
- At Borzo, waiting longer than 15 minutes, the way back, and cancelling after a rider has accepted can cost extra. The app asks for cash at the first stop, and Borzo refuses the booking when our account can't do that.

**What the app does, step by step**

1. `rider_trip(order_id)` checks the person and the order. It returns the partners that are on and what they have to know: both addresses with their places on the map, the phone number of the person who books, the customer's phone number, and the landmark.
2. The app asks these partners for their price. One that can't take the order is left out.
3. `request_rider(...)` checks the order again and saves the booking as `requested`, before the partner hears of it. Its id goes along as our number.
4. The app books, and `save_ride(...)` saves the answer. When no answer comes, the booking stays `requested`, and the check a minute later finds the ride by our number. A ride that the partner does not know after 2 minutes never arrived there, and is over.

`request_rider`, `save_ride` and `open_rides` are only for the server.

**What a ride does to the order**

| Ride | Order |
|---|---|
| Searching, found, at the shop | Stays Accepted or Preparing |
| The rider has the goods | Out for delivery |
| Delivered | Delivered, paid by UPI |
| Comes back | Stays Out for delivery |
| Is back in the shop | Stays Out for delivery until the shop delivers it itself, or cancels it with a reason |
| Nobody accepted within `rider_search_timeout_min`, or the partner cancelled | Stays as it was. The shop books again, or delivers it itself |

- The steps write their `order_event` without an actor.
- The shop gets a push alert when the rider waits there, when no rider comes, and when the order comes back. They go to the same phones as new orders.
- The customer sees where the ride stands, through the computed column `rider` of `order`. The rider's name, number and live map are there from the moment a rider accepts until the order is delivered.
- Every change of a ride sends the event `changed` to the shop and the customer, as for orders.
- Cancelling the order cancels the rider too. So does "Out for delivery" while the partner is still searching: the shop then goes itself. When a rider is on the way or in the shop, "Out for delivery" means that the rider has the goods.
- A partner's messages only say where to look. The app always asks for the ride itself, so a message that is late, comes twice or never comes does no harm. An older answer never replaces a newer one.
- A 422 of `rider_trip`, `request_rider` or `cancel_rider` has `riders`, `fulfilment`, `status`, `payment`, `weights`, `booking`, `partner` or `paid` in `details`. The two routes answer with `{ "error": "..." }`, in words for the shop: 409 when the price went up, 422 when it cannot be done, 503 when no partner answers.
- Without `BORZO_API_URL` the app uses Borzo's server for tests. Then no rider comes, nothing costs money, and the screen says so.
- Goods that riders refuse, such as alcohol, tobacco, knives, animals and anything that burns easily, are named before the booking.

### Activity log and dashboard

These are database functions too. The owner sends the `shop_id` of their shop. The Super Admin can send any shop, or leave it out in the log to see all shops. Everyone else gets a 403.

- `read_activity(shop_id?, actor_id?, type?, older_than?)` returns `entries`, `names` and `next`.
  - An entry is everything of one type that was saved together: `at`, `shop`, `who`, `type`, `order_id` and `changes`, which are the rows with their values before and after. The types are `orders`, `products`, `staff`, `shop` and `subscription`.
  - `who` is empty when nobody of the shop did it: an order ran out of time, or a rider moved it on. Owners see the Super Admin as "Ezyo". Someone who left the shop keeps their name in the log, but their phone number is not shown.
  - `names` has the names for the ids in the rows, also of products that were deleted. The ids in the rows of orders are not in it.
  - It returns the 30 newest saves. For the ones before, send `next` as `older_than`, as the text you got: a JavaScript date drops the last digits.
- `activity_people(shop_id?)` returns `id` and `name` of everyone who changed something, for the filter. Customers who only ordered or cancelled are left out.
- `shop_numbers(shop_id)` returns `today` and `week`, each with `orders`, `delivered`, `delivered_value`, `accepted`, `seconds_to_accept` and `ended`: why orders were rejected or cancelled, with how many.
  - An order counts for the day it was placed. The day starts at midnight in India, and the week on Monday.
  - The value is what customers paid for delivered orders, with the delivery fee.
  - The time to accept ends when the shop accepts, or removes items and asks the customer. Orders the shop did not accept have none.

### Super Admin

- `save_shop(shop_id, code, name, shop_category_id, address, lat, lng, owner_phone, monthly_amount, owner_name?)` adds a shop with its owner and an unpaid subscription, or changes the one with this id. Make the id when the form opens: a second tap then changes the shop that the first one added. A 422 has `code` or `owner` in `details`.
- The owner is a phone number. The first login with it finds the profile, and so the shop. A person can own one shop, because the app opens one shop for each person.
- `save_shop` also takes `can_book_riders?`. Without it, an old shop keeps what it has and a new one can't book riders.
- A new shop has no opening hours, a radius of 0 and no paid subscription, so customers do not see it until the owner has set it up and Ezyo has confirmed a payment.
- Shop categories, Ezyo's size lists and `app_setting` have no function. The app writes the tables, and the database refuses to delete a category or a list that is still used.
- The app does not let a size go from a list while products have it, because those products could not be saved any more.

### Subscription

- `paid_until` is the last paid day, in India. Customers see the shop for 3 more days ([ADR-013](decisions/ADR-013-offline-subscriptions.md)). That depends on this date alone, not on `status`.
- `mark_subscription_paid(shop_id)` is the owner's "Paid, notify Ezyo". It sets `payment_sent` and the time, and a second call keeps the first time. It leaves `paid_until` alone, so a hidden shop comes back when Ezyo confirms the payment, not before.
- `confirm_payment(shop_id, seen_paid_until, note?)` is for the Super Admin, after looking for the money. It adds a month and returns the new `paid_until`. `seen_paid_until` is the date on the screen: when it is another one by now, the payment was confirmed already and nothing is added. The month follows the last paid day, also in the 3 days after it. For a new shop, and for one that was hidden, it starts today.
- When `paid_until` is over, `active` becomes `lapsed`. `payment_sent` stays until Ezyo has looked for the money.
- Owners pay to `ezyo_upi_id` with the name `ezyo_upi_name`, both in `app_setting`.
- The owner is reminded above the orders of the shop, from 5 days before the end.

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
  Note over DB,FCM: Every notify above goes DB → webhook → App → FCM. An auto-cancel notifies both.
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

- Rule violations return 422 with the seller-facing message from the spec (R1 to R9 table) in `message`, and the rule, such as `R2`, in `details`.
- Something that was deleted, or never existed, returns 404 with a message such as "This item no longer exists." or "This size no longer exists."
- Permission failures return 403; RLS returns no rows, never another shop's data.
- Checkout uses an idempotency key so a double tap creates one order.
- Push sends retry twice with backoff; a failed push never blocks a state change.
- While someone looks at Ezyo, the page says it with a pop-up and the phone shows no notification: a new order for the shop, and every change of the shop for the customer. The service worker asks the page first. It also tells the windows in the background which change it has shown, so a customer hears about it once. An iPhone shows the notification every time.
- The shop's side of a push is the owner and the staff with alerts on. A phone that Firebase no longer knows loses its `device` row.
