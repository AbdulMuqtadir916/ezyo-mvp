# 03. Architecture

Source: studio steps 3 to 5. Decided in [ADR-001](decisions/ADR-001-single-nextjs-app-on-supabase.md).

**Style:** a modular monolith. One Next.js app (App Router, TypeScript) with three route groups, on Supabase and Vercel. Row-level security in Postgres replaces most backend authorisation code. V1 may split into services once the pilot shows where the load and the edge cases are.

## Capacity (pilot)

| Measure | Pilot estimate | Note |
|---|---|---|
| Shops | 10 (12 signed to cover dropouts) | One neighbourhood |
| Customers | 100 | ~50 order in the first 2 weeks |
| Orders | Under 50 a day, peak under 1 a minute | Evening peak |
| Catalogue | 30 to 50 items per shop, under 1,000 nodes total | Images in Supabase Storage |
| Storage | Under 1 GB | Mostly product images |

Nothing here needs tuning. What breaks first at 10× is push reliability on shop phones and the per-minute timeout job, not the database.

## System context (C4 level 1)

```mermaid
flowchart LR
  C([Customer]) -->|browse, order, confirm| E[Ezyo web app]
  S([Shop owner / staff]) -->|catalogue, accept, deliver| E
  A([Super Admin]) -->|shops, settings, subscriptions| E
  E -->|phone OTP, web push| FB[Firebase]
  E -->|map tiles, pins| OSM[OpenStreetMap]
  E -->|address search| PH[Photon]
  E -->|errors| SN[Sentry]
  E -->|product analytics| PH[PostHog]
  S -. cash / UPI at the door .- C
```

## Bounded contexts

| Context | Responsibility | Owns data | Publishes events |
|---|---|---|---|
| Identity | OTP login, profiles, role switch | profiles | user signed in |
| Shops | Shop setup, delivery settings, staff, subscriptions | shop, staff_member, subscription | shop went live, subscription lapsed |
| Catalogue | Tree, variants, size templates, stock | catalog_node, product_details, size_template, size_variant, weight_config | item hidden, out of stock |
| Ordering | Cart, checkout, lifecycle, timeouts | order, order_item, order_event | order status changed |
| Platform admin | Shop categories, app settings, activity log | shop_category, app_setting, activity_log | setting changed |

## Containers (C4 level 2)

```mermaid
flowchart TB
  subgraph Phone["Customer / shop phone (PWA)"]
    UI["Next.js pages<br/>/ customer · /shop seller · /admin"]
    SW["Service worker<br/>Firebase web push"]
  end
  subgraph Vercel
    SA["Next.js server actions + route handlers<br/>(TypeScript)"]
  end
  subgraph Supabase["Supabase (Mumbai)"]
    PG[("Postgres<br/>RLS, triggers, activity log")]
    RT["Realtime<br/>order updates"]
    ST[("Storage<br/>images")]
    CR["pg_cron<br/>timeout job, every minute"]
  end
  FBA["Firebase Auth<br/>phone OTP"]
  FCM["Firebase Cloud Messaging"]
  UI -->|sync HTTPS| SA
  UI -->|OTP| FBA
  SA -->|SQL with user JWT| PG
  UI -->|subscribe| RT
  RT --> PG
  SA --> ST
  CR -->|cancel expired orders| PG
  PG -.->|webhook on every order event| SA
  SA -->|async send push| FCM
  FCM --> SW
```

## Key flows

1. **Order placed:** customer page → server action validates hours, radius, minimum and step rules → inserts order (status New, `accept_deadline` = now + 15 min) with name and price snapshots → push to owner and staff with alerts on → Realtime refreshes the seller screen, which plays a sound.
2. **Seller acts:** accept, reject with reason, or remove items (→ Awaiting customer, `confirm_deadline` = now + 10 min). Every change writes an `order_event` and an `activity_log` row and pushes the customer.
3. **Timeout:** `pg_cron` runs every minute and cancels New orders past `accept_deadline` and Awaiting orders past `confirm_deadline`. A failed push never undoes the cancellation.
4. **Push:** the browser changes orders through database functions, and the timeout has no browser. So the one place that sees every change is the `order_event` table. Postgres cannot call Firebase itself: a trigger there calls a Next.js route (`hooks/order-event`) after the commit, and the route sends the push. `public/sw.js` shows it on the phone.

## Single points of failure

| Point | Effect | Mitigation |
|---|---|---|
| Firebase OTP | Nobody can log in | Test on Jio, Airtel, Vi on day 2; Blaze plan; admin test number |
| Push to shop phone | Shop misses order | Sound while screen open; Super Admin flags orders over 5 min and phones the shop; 15-min auto-cancel |
| Supabase project | Whole app down | Managed service; daily backups; status page watched on launch day |
| Timeout job | Orders wait forever | Job health shown on Super Admin dashboard (oldest New order age) |
