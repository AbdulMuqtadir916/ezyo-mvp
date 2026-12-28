# 07. Operations

Source: studio steps 10, 12 and 13.

## Environments and deploy

| Environment | Where | How |
|---|---|---|
| Development | Vercel preview URL per pull request, and laptops. Own Supabase and Firebase projects, with the test data | Automatic on every PR |
| Production | Vercel production URL. Own Supabase (Mumbai) and Firebase projects, with real shops and customers only | Merge to `main` |

Why: [ADR-023](decisions/ADR-023-two-environments.md). How to set up production: [supabase/README.md](../supabase/README.md#setting-up-production).

Database changes are SQL migration files in the repo. Each one goes this way:

1. Apply it to development and try the pull request on its preview.
2. When abdul has approved the pull request, apply it to production.
3. Merge. Vercel deploys the app that needs it.

## Reliability

> **Estimates to confirm.** The numeric targets below were estimated while writing the design. abdul has not confirmed them yet.

| Concern | Target | How |
|---|---|---|
| Order loop availability | 99.5% of pilot opening hours | Managed Vercel and Supabase |
| Seller alert | Push within 10 s | Firebase web push + sound while orders screen is open |
| No stuck orders | Every order ends Delivered, Rejected or Cancelled | `pg_cron` timeout job every minute |
| Backups | Daily | Supabase automatic backups |

## Observability

- **Sentry** for front-end and server errors.
- **PostHog** for funnels: sign-in → first order → repeat order.
- **Super Admin dashboard** flags orders waiting over 5 minutes, so the team can phone the shop.
- **Edge-case log** started on launch day; it becomes the V1 backlog.

## Launch runbook (Wed 30 Dec)

1. Confirm all 10 shops show as live with catalogues and active subscriptions.
2. Shops share their `?shop=<code>` links with the first 30 customers, then the rest over 3 days.
3. Watch the Super Admin dashboard during opening hours; phone any shop with an order waiting over 5 minutes.
4. Log every edge case the same day.

## If a day slips

Cut in this order: custom size templates, Duplicate, drag to reorder, Recently ordered (keep search), then subscriptions (hide unpaid shops by hand). Never cut permissions, the order loop, push or the test day.
