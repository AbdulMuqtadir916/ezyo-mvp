# 01. Problem and scope

Source: studio steps 0 and 2. Settled 21 Dec 2026.


## Problem statement
For neighbourhood shops and home businesses (meat shops, grocers, home kitchens) and their regular customers, who today take and place orders by phone and lose orders when the line is busy, Ezyo will let each shop publish its catalogue and receive, adjust and track orders in one mobile web app, unlike phone calls and WhatsApp lists that leave no record and no confirmation.

## Users and personas
- Customer: lives in the pilot neighbourhood; orders 1 to 3 times a week on an Android phone (some iPhones); low tolerance for sign-up friction; logs in with mobile OTP.
- Shop owner: runs one shop; uses a shared Android phone at the counter; needs to hear new orders, accept or adjust them in seconds, and set hours, radius, fees and payment methods.
- Staff: works the counter or the catalogue; acts only within the permissions the owner ticks (presets: Order handler, Catalogue manager, Manager).
- Super Admin (Ezyo team): onboards shops and owners, runs shop categories, size templates, timeouts and offline subscriptions, and watches all orders during the pilot.

## Business goals and success metrics
- 10 shops live with real catalogues and prices on launch day (baseline 0, target 10, by Wed 30 Dec 2026).
- 100 customers signed in, and at least 50 place one order in the first 2 weeks (baseline 0, target 50 ordering, by 13 Jan 2027).
- Shops answer every order within 10 minutes; no order is lost (hard auto-cancel at 15 minutes).
- A written edge-case log that becomes the V1 backlog.

## In scope
Admin-owned shop categories; seller-built catalogue tree up to 5 levels with rules R1 to R9; variant modes none, size (templates + custom) and weight (steps, ±10% actual weight); Manage Products (edit, hide, out of stock, move, duplicate, delete, reorder); customer shop list filtered by radius and opening hours, search and Recently ordered; order loop with manual accept, reject with reason, remove items with customer confirmation, 15 and 10 minute auto-cancel, staff cancel with reason, customer cancel while New; delivery settings (hours, radius, minimum order, flat fee, free-delivery threshold, Cash/UPI); staff presets with tick boxes; Firebase web push plus in-app sound; full activity log; owner and Super Admin dashboards; offline subscriptions with a 3-day grace period; delivery partners, next to delivery by the shop (added by abdul on 26 Dec 2026, planned in [#86](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/86)); self pickup from the shop (added by abdul on 26 Dec 2026, [#85](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/85)).

## Non-goals and later
In-app payments, refunds and settlements; delivery slots and pincode areas; native apps (PWA only); microservices (V1); loud repeating alarm and SMS/WhatsApp fallback; size × colour, size charts and stock count screens; businesses with several branches and ownership transfer; free-text chat; activity log export; CSV catalogue import.

## Stakeholders
| Stakeholder | Role | RACI | Main concern |
|---|---|---|---|
| abdul | Lead, product owner | A | Launch on 30 Dec with 10 live shops |
| Arbaz (Dev A) | Database, permissions, seller side, catalogue | R | Server-side rules and RLS correct |
| Samad (Dev B) | Login, customer side, admin screens | R | OTP and push work on real phones |
| Field member | Shop visits, catalogue entry, owner training | R | Shops ready and trained before launch |
| Shop owners (10) | Pilot sellers | C | Never miss an order; simple catalogue entry |
| Pilot customers (100) | Buyers | I | Fast ordering, clear changed-order confirmation |

---


## Constraints, assumptions and risks


### Budget
Free tiers where possible: Supabase, Vercel, Sentry and PostHog free; Firebase Blaze plan only if OTP volume needs it (pay-as-you-go, about ₹0 to a few hundred rupees a month at pilot volume).

### Timeline and milestones
Build Tue 22 to Mon 28 Dec 2026 (6 working days, Sun 27 off), test with real shops Tue 29 Dec, launch Wed 30 Dec. Daily deploy to the live Vercel URL.

### Team and skills
abdul (lead: setup, data, testing); Arbaz (Dev A) (database, permissions, seller side, catalogue); Samad (Dev B) (login, customer side, admin screens); field member (shop visits, catalogue entry, training). Developers work 12 hours a day, Sundays off.

### Mandated or existing technology
Next.js (App Router) + TypeScript, Tailwind + shadcn/ui with Ezyo design tokens (Plus Jakarta Sans, #19E085, #06054B, 390px mobile-first), Supabase (Postgres, RLS, Storage, Realtime, cron) in Mumbai, Firebase Phone Auth and web push, OpenStreetMap, Vercel, Sentry, PostHog. No existing code.

### Regulatory and compliance
India DPDP Act 2023 for customer phone numbers and addresses; data hosted in Mumbai. No payments pass through the app, so no PCI DSS. Firebase OTP avoids DLT registration.

### Assumptions
| Assumption | If wrong | How to validate | Status |
|---|---|---|---|
| 10 shops will sign up before launch | Launch with empty shops | Field member signs 12 shops; track daily | Open |
| Firebase OTP arrives on Jio, Airtel and Vi | Nobody can log in | Test on Day 2 on all three networks | Open |
| Shop phones get web push reliably | Missed orders | Test on a real shop Android phone and an iPhone with app on home screen (Sat 26 Dec) | Open |
| Owners can enter their own catalogue in the app | Catalogues not ready | Field member helps during training; cap at top 30 to 50 items | Open |
| Two developers fit 16 to 18 dev-days into 6 days | Slip past 30 Dec | Daily deploy; cut order agreed in advance | Open |

### Risks
| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Shop misses a new order (phone locked, tab closed) | High | High | Push + sound; Super Admin flags orders over 5 minutes and phones the shop; 15-min auto-cancel | abdul |
| OTP not delivered or Firebase limits hit | Medium | High | Test early; enable Blaze; admin test number as last resort | Samad (Dev B) |
| Weighed items differ from cart amount | High | Medium | Checkout shows estimate; seller sets actual weight within ±10% | Arbaz (Dev A) |
| Catalogues not ready by launch | Medium | High | Collect from Day 1; top 30 items per shop | Field member |
| Fatigue bugs late in the build | High | Medium | Fixed test day; cut order: custom size templates, Duplicate, reorder, Recently ordered, then subscriptions | abdul |
| Shop runs out of an item after the order | Medium | Medium | Remove item → customer confirms; "also mark out of stock" ticked by default | Arbaz (Dev A) |
