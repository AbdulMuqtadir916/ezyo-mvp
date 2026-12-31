# 06. Security and privacy

Source: studio step 11.

| Area | Control |
|---|---|
| Authentication | Mobile OTP through Firebase Phone Auth; Supabase accepts the Firebase JWT (third-party auth). No passwords. |
| Authorisation | Row-level security on every table, checked against `profiles.is_super_admin`, `shop.owner_user_id` and `staff_member.permissions`. Server actions re-check and return 403. |
| Roles | Super Admin, Owner (all permissions for their shop), Staff (preset + tick boxes), Customer. One phone can be customer and staff. |
| Data isolation | Customers see only non-hidden nodes; a shop sees only its own orders and customers who ordered from it. Editing an id in a URL returns nothing. Without a login only shops and prices can be seen, see [Without signing in](#without-signing-in). |
| Personal data | Phone, name and addresses, stored in Supabase Mumbai (India DPDP Act 2023). Shown to a shop only for its own orders, and the address only for a delivery. People can read what Ezyo saves at `/privacy`: change that page, with its date, when Ezyo saves something new. It names Google, because Google's terms ask for that, and no other company. A delivery partner gets personal data too, see [Riders](#riders): the page says that without naming one. |
| Payments | None in the app. No card or UPI credentials stored; only the method recorded. Customers with an order see the phone number, UPI ID and QR code that the shop gave for payments. Like the rest of the `shop` table, anyone signed in could read them. |
| Secrets | Supabase service key, Firebase admin key, the database webhook secret, and the keys, logins and callback secrets of the delivery partners only in Vercel environment variables, never in the client or the repo. |
| Audit | Activity log trigger on every change: who, what, before, after, shop, time. Staff cannot view it. |
| Abuse | Firebase OTP rate limits; checkout idempotency key; Supabase rate limits on auth. Reading without a login has no limit on the number of requests; the database stops each one after 3 seconds. |

## Who can read and change what

Enforced by the database for every request, whichever screen or tool it comes from. "Staff" means staff of that shop with the tick box named. Owners have every tick box in their own shop.

| Table | Read | Change |
|---|---|---|
| profiles | Yourself; an owner's staff; customers of a shop, for people with `orders.view`; Super Admin | Your own name. Super Admin adds a person by phone, and so does an owner who adds staff |
| customer_address, device | Only yourself | Only yourself |
| shop | Everyone logged in | Owner: settings, pin and address. Super Admin: also adds shops, sets the code, name, owner and category, and switches riders on |
| shop_category, app_setting | Everyone logged in | Super Admin |
| staff_member | That person; the owner; Super Admin | Owner: adds by phone number, sets the preset and tick boxes, removes |
| subscription | Owner; Super Admin | Super Admin. The owner can only say that it is paid, with `mark_subscription_paid(shop_id)` |
| catalog_node, product_details, size_variant, weight_config | Everyone, unless hidden. Without a login only shops with a paid subscription. Hidden ones: staff with `catalogue.edit` or `stock.edit`; Super Admin | Database functions only |
| size_template | Presets: everyone logged in. A shop's own: `catalogue.edit`; Super Admin | A shop's own: `catalogue.edit`. Presets: Super Admin |
| order, order_item, order_event | The customer who placed it; `orders.view`; Super Admin | Database functions only |
| rider_booking | `orders.view`; Super Admin. The customer only gets `order.rider`: where the ride stands, what they pay the rider, and the rider's name, number and live map during the ride | `orders.update`, with database functions. What the partner says can only be saved by the server |
| activity_log | Owner; Super Admin | Nobody; triggers write it |

- Before login only the catalogue above can be read, and nothing can be changed. See [Without signing in](#without-signing-in).
- The catalogue and orders have rules a policy cannot check (R1 to R9, totals, order states), so even the app cannot write to those tables directly. It calls a database function, which checks the permission first and answers 403 when it is missing.
- Nobody can read `firebase_uid` or `referred_by_shop` from `profiles`, so a shop never learns which shop sent a customer. Only `ensure_profile` returns them, and only your own. List the columns you want: `select *` on `profiles` is refused.
- After every OTP login the app calls `ensure_profile(shop_code)`. The first call makes the profile, or links the one made when that phone number was added as an owner or staff member. The phone number comes from the Firebase token, never from the request. Later calls save the number if it was changed in Firebase, so that the old number no longer opens this profile. If someone just stops using a number, its next holder still lands in the old profile: a phone login cannot tell them apart.
- An owner adds staff with `add_staff(shop_id, phone, role_preset, permissions?, receives_order_alerts?, name?)`: by phone number, never by id. Owners can read the phone numbers of their staff, so adding people by id would show them anyone's number. The name is saved only when that person has none yet. Someone who already works in the shop is refused with 422 `staff`, unless everything is the same as before (a second tap). The owner's own number is refused too.
- Live updates go to a private channel that only people with `orders.view` in that shop can join, and to one that only the customer can join. The message says that something changed, and nothing else. No table is published for Realtime's "Postgres changes": those also tell people without a login that a row was added.
- The app saves a push token with `register_device(token)`. When someone else logs in on the same phone, the token moves to them, so the first person's alerts stop there.
- Everyone logged in can read every shop, because past orders show its name. The shop list, the shop page and checkout have to leave out a shop that is hidden because its subscription lapsed ([ADR-013](decisions/ADR-013-offline-subscriptions.md)).

## Without signing in

Customers can look around first and log in when they order ([ADR-021](decisions/ADR-021-look-around-without-signing-in.md)). The app then uses the database role `anon`, which can do only this:

| What | With |
|---|---|
| See which shops deliver to a place: name, kind of shop, distance, open or closed, minimum order, delivery fee | `nearby_shops` |
| Read what shops with a paid subscription sell, except hidden items | `catalog_node`, `product_details`, `size_variant`, `weight_config`, `is_visible`, `child_kind` |
| See what a cart costs at a place | `quote_cart` |

- Everything else is refused: people, addresses, orders, staff, subscriptions, the activity log, settings, and the `shop` table with the owner, the address, the opening hours, and the UPI ID and phone number for payments.
- `supabase/tests/21_without_signing_in_test.sql` checks every table and every function, also those that are added later. It fails when one that is not in this list can be used without a login.
- Anyone can copy the catalogue and the prices of all shops, a competitor too.
- Anyone can work out where a shop is, from its distances to a few places. Rounding them would not prevent it.
- The chosen place stays on the phone. Ezyo gets it to find shops and work out prices, but does not save it. The map and the address search send it, and the words typed, to Google ([ADR-022](decisions/ADR-022-google-maps.md)). Google gets no name, number or account.

## Riders

When a shop books a rider, the delivery partner gets the name and address of the shop, the phone number of the person who books, the address, landmark and phone number of the customer, what kind of goods it is, and the weight. It gets no name of the customer and no list of items, and nothing before somebody at the shop asks for a price.

- The price and the booking go through the app's server, which runs `rider_trip` as the person who asks. The database checks `orders.update` there, and the rules of the order again when the booking is saved.
- Anyone can call `hooks/borzo` and `hooks/quick`. Without the right signature or secret the app answers 401. With it, the message only makes the app ask the partner itself, so not even a real message can change an order by what it says.
- The rider's name and phone number are for the people of the shop with `orders.view`, and for the customer until the order is delivered. They are deleted 30 days after the ride.
- `/api/admin/riders` tells the Super Admin whether a login is there, never what it is.

## Catalogue photos

The `catalogue-images` bucket holds category and product photos at `<shop_id>/<file name>`. Anyone can view a photo. Only people with `catalogue.edit` can add or delete one, and only in their own shop's folder. JPEG, PNG or WebP, 2 MB at most.

Items and sizes keep only that path, and the database refuses anything outside the folder of their own shop. A photo on another website could tell that site who opens the shop, and could change later. In the app, `photoUrl(path)` in `src/lib/shop/photos.ts` makes the web address.

A UPI QR code goes to `<shop_id>/upi/<file name>`. Customers pay to it, so only the owner can add or delete files there, not staff with `catalogue.edit`.

A copy of a product shares its photos with the original. After an edit or a delete, the app removes the files that no item and no size uses any more.
