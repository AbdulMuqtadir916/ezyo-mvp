# 02. Requirements

Source: studio step 1, the two specs in `docs/source/`.


## Core journeys (happy paths)
1. Customer: open shop link (?shop=code) → choose where to deliver (search, current location or map) → see open shops in radius → browse tree or search → add count/size/weight items → see the total → OTP login → add the flat to the address → checkout (min order, fee, payment method) → order New → push on every status → Delivered.
2. Seller: push on new order, or a pop-up with a sound while Ezyo is open → open order → accept (adjust weight ±10%) or reject with reason, or remove unavailable items → Preparing → Out for delivery → Delivered with Cash/UPI recorded.
3. Self pickup: customer chooses Self pickup at checkout (no fee, sees where the shop is) → seller accepts as usual → Ready for pickup → push to the customer → customer or seller marks it Picked up.
4. Changed order: seller removes items → customer sees diff, new total and 10-minute countdown → Confirm (Accepted) or Cancel.
5. Catalogue: owner adds item → "Mark as category?" → category or product with variant mode → manage tree.
6. Onboarding: Super Admin creates shop, category, map pin and owner phone → owner logs in with OTP → sets hours, radius, fees, payment, staff → builds catalogue → shop live once catalogue in and subscription active.

## Admin, support and back-office needs
Super Admin screens for shops and owners, shop categories, item fields, admin size templates, timeout settings and subscription confirmation; Super Admin dashboard (shops with subscription status, payments to confirm, today's orders, orders waiting over 5 minutes); full activity log for all shops; owner dashboard (today and week orders, completed value with deliveries and pickups, average accept time, cancellations and rejections with reasons); owner activity log for their shop.

## Functional requirements
| ID | Story | Priority | Acceptance criteria |
|---|---|---|---|
| FR1 | As anyone, I log in with my mobile number and an OTP | Must | Firebase OTP accepted by Supabase; works on Jio, Airtel and Vi; session lasts weeks; a customer logs in to order, not to look around |
| FR2 | As an owner, I build a catalogue tree with "Mark as category?" | Must | API refuses R1 to R9 violations (mixed children, depth 6, delete non-empty category) |
| FR3 | As an owner, I sell by count, size or weight | Must | Size price grid with "same price for all"; custom size list reusable; weight lines refuse off-step or out-of-range amounts |
| FR4 | As an owner, I manage products (hide, out of stock, move, duplicate, reorder) | Must | Hide removes subtree from customer APIs; Move lists only valid targets incl. subtree depth |
| FR5 | As a customer, I see only open shops within the delivery radius | Must | Straight-line distance from map pins; works without a login, for any place on the map; checkout blocked when closed, outside radius or below minimum |
| FR6 | As a customer, I search a shop and reorder recent items | Should | Search and Recently ordered on every shop page |
| FR7 | As a seller, I accept, reject with reason, or remove unavailable items | Must | Reject without reason refused; removal moves order to Awaiting confirmation with recalculated totals |
| FR8 | As a customer, I confirm or cancel a changed order | Must | Diff, new total, countdown; no answer in 10 min → Cancelled and seller notified |
| FR9 | As the system, I auto-cancel orders the seller ignores | Must | New order cancelled at order_accept_timeout_min (15) |
| FR10 | As a seller, I adjust weighed lines within ±10% | Must | Outside ±10% refused; totals recalculate; customer sees new amount |
| FR11 | As a seller, I move the order to Delivered and record payment | Must | Delivered requires Cash or UPI recorded |
| FR12 | As staff, I cancel an accepted order with a reason; as a customer, I cancel only while New | Must | Reason required; customer cancel refused after New |
| FR13 | As an owner, I add staff with presets and tick boxes | Must | Staff without a permission get 403; alerts go only to owner and staff with alerts on |
| FR14 | As sellers and customers, we get push notifications | Must | Firebase web push for new order, confirm/decline, auto-cancel and every status change; a pop-up and a sound on every page while Ezyo is open, for a shop about new orders and for a customer about every change of the shop. Shops hear an alarm and customers a softer sound, both Ezyo's own, and can pick another in Profile; with Ezyo closed the phone plays its own |
| FR15 | As an owner and Super Admin, I view the activity log | Should | Every change logged with who, what, before, after, shop, time; staff cannot view |
| FR16 | As Super Admin, I manage offline subscriptions | Could | Owner taps "Paid, notify Ezyo"; confirm adds a month; reminders 5 days before and on lapse; hidden after 3-day grace |
| FR17 | As owner and Super Admin, I see dashboards | Should | Metrics listed under admin needs |
| FR18 | As a customer, I see on my order how to pay the shop with UPI | Should | The phone number, UPI ID and QR code that the shop filled in, and the total; only after the shop accepted and the total is final; the number and the ID can be copied; Pay copies the number and opens the UPI app the customer chose |
| FR19 | As a customer, I collect my order from the shop myself | Must | No delivery fee; the radius and the minimum order count as for a delivery; the shop does not see my address; the customer or the shop marks it as picked up |

## Quality attributes

> **Estimates to confirm.** The numeric targets below were estimated while writing the design. abdul has not confirmed them yet.

| Attribute | Scenario | Target | Rank |
|---|---|---|---|
| Availability | A customer places an order during opening hours | Order loop works 99.5% of pilot hours | High |
| Performance | Seller receives a new order | Push arrives within 10 seconds; shop list loads in under 2 s on 4G | High |
| Security | Staff member or customer edits an id in a URL | RLS denies access to other shops' data; 403 on missing permission | High |
| Usability | Owner on a 390px Android phone | Accept an order in 2 taps; catalogue item added in under 1 minute | High |
| Durability | Order placed | No order lost; name and price snapshot on every line | High |
| Observability | Something breaks in production | Errors in Sentry, events in PostHog, full activity log | Medium |
| Cost | Pilot month | Under ₹2,000 a month on free tiers plus OTP | Medium |
| Privacy | Customer phone and address stored | Visible only to the shop they ordered from and Super Admin; data in Mumbai region (DPDP) | Medium |
| Scalability | Pilot load | 10 shops, 100 customers, under 1 order a minute; no tuning needed | Low |


## Spec acceptance criteria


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
- [ ] A pickup order has no delivery fee, and can be marked as picked up by the customer and by the shop.

