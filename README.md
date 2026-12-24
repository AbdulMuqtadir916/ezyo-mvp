# Ezyo MVP

A mobile web app where neighbourhood shops list their catalogue and customers order in the app instead of phoning.
Shops deliver themselves and customers pay cash or UPI at the door. Pilot: 10 shops and 100 customers.

**Status:** M2 Catalogue core, due Wed 23 Dec 2026 · M1 Foundation is past its date with 0 of 8 done · 37 issues open, 0 closed · launch Wed 30 Dec 2026

## Documents (17)

| File | What it answers | Owner | Last updated |
|---|---|---|---|
| [README.md](README.md) | What Ezyo is, who builds it, where everything is | abdul | 2026-12-23 |
| [docs/01-problem-and-scope.md](docs/01-problem-and-scope.md) | Why we build it, for whom, success metrics, scope, constraints and risks | abdul | 2026-12-22 |
| [docs/02-requirements.md](docs/02-requirements.md) | Journeys, functional requirements, quality targets, acceptance criteria | abdul | 2026-12-22 |
| [docs/03-architecture.md](docs/03-architecture.md) | How the system fits together, capacity, containers, failure points | abdul | 2026-12-22 |
| [docs/04-data-model.md](docs/04-data-model.md) | Tables, relationships, indexes, consistency | abdul | 2026-12-22 |
| [docs/05-api-and-flows.md](docs/05-api-and-flows.md) | API surface, order state machine, sequence and class diagrams | abdul | 2026-12-22 |
| [docs/06-security.md](docs/06-security.md) | Auth, RLS, roles, personal data, secrets | abdul | 2026-12-22 |
| [docs/07-operations.md](docs/07-operations.md) | Environments, reliability, observability, launch runbook, cut order | abdul | 2026-12-22 |
| [docs/08-team-and-plan.md](docs/08-team-and-plan.md) | Team, milestones, update channels | abdul | 2026-12-22 |
| [docs/09-design-system.md](docs/09-design-system.md) | Colours, type, components, screen list, approved colour fixes | abdul | 2026-12-22 |
| [docs/design.json](docs/design.json) | The studio project, for importing again | abdul | 2026-12-22 |
| [docs/decisions/](docs/decisions/) | 19 decision records (ADRs) | abdul | 2026-12-22 |
| [docs/source/](docs/source/) | The two specs and the design system | abdul | 2026-12-22 |
| [supabase/README.md](supabase/README.md) | How to run the database on your computer, and its tests | Arbaz | 2026-12-22 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Branches, pull requests, issues | abdul | 2026-12-22 |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents (Claude Code, Codex) | abdul | 2026-12-22 |
| [CLAUDE.md](CLAUDE.md) | One line that loads AGENTS.md in Claude Code | abdul | 2026-12-22 |

## Team

| Name | Role | Areas | GitHub | Slack |
|---|---|---|---|---|
| Abdul Muqtadir | Lead, PR approver | ops, launch, testing | [@AbdulMuqtadir916](https://github.com/AbdulMuqtadir916) | @muqtadir |
| Arbaz | Dev A | database, catalogue, seller, orders | [@arbaztrunkq](https://github.com/arbaztrunkq) | @arbaz |
| Abdus Samad | Dev B | auth, customer, admin, notifications | [@samad-012](https://github.com/samad-012) | @samad |
| Field member | Shop visits, catalogue entry, training | shops | — | — |

## Milestones

| Milestone | Due | Scope | Done |
|---|---|---|---|
| M1 Foundation | 2026-12-22 | Accounts, schema, RLS, app shell, OTP login | 0 of 8 |
| M2 Catalogue core | 2026-12-23 | Tree API with R1-R9, Add item, radius shop list, shop page | 0 of 5 |
| M3 Catalogue tools and checkout | 2026-12-24 | Manage Products, size templates, product pickers, cart, checkout | 0 of 5 |
| M4 Order loop | 2026-12-25 | Seller and customer order screens, timeouts, web push | 0 of 6 |
| M5 Staff, admin and logs | 2026-12-26 | Staff, activity log, dashboards, Super Admin screens | 0 of 6 |
| M6 Finish and real data | 2026-12-28 | Subscriptions, Recently ordered, delivery settings, PWA, 10 shops loaded | 0 of 5 |
| M7 Test day | 2026-12-29 | Real test orders in every shop | 0 of 1 |
| M8 Launch | 2026-12-30 | Pilot launch with 10 shops and 100 customers | 0 of 1 |

## Work by person

**Abdul Muqtadir** (@AbdulMuqtadir916)

- [#2](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/2) Set up Supabase, Firebase, Vercel and access for both developers (M1)
- [#7](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/7) Next.js app shell with Ezyo design tokens, Sentry and PostHog (M1)
- [#14](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/14) Test OTP on Jio, Airtel and Vi and check the Firebase plan (M2)
- [#25](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/25) Run a full order on two phones (M4)
- [#31](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/31) Test push on a real shop Android phone and an iPhone (M5)
- [#36](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/36) Create the 10 pilot shops and get catalogues entered (M6)
- [#37](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/37) Test day: two real orders per shop (M7)
- [#38](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/38) Launch the pilot and start the edge-case log (M8)

**Arbaz** (@arbaztrunkq)

- [#3](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/3) Create all tables and migrations (M1)
- [#4](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/4) Row-level security per role and permission (M1)
- [#5](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/5) Activity log triggers (M1)
- [#6](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/6) Seed data for development (M1)
- [#10](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/10) Catalogue tree API enforcing R1 to R9 (M2)
- [#11](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/11) Add item with Mark as category and three variant modes (M2)
- [#15](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/15) Manage Products actions (M3)
- [#16](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/16) Size templates with + Custom (M3)
- [#20](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/20) Seller orders screen with accept and reject (M4)
- [#21](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/21) Remove items, status updates, staff cancel and payment on Delivered (M4)
- [#22](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/22) Timeout job for auto-cancel (M4)
- [#26](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/26) Staff screen with presets and tick boxes (M5)
- [#27](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/27) Activity log screen (M5)
- [#28](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/28) Owner dashboard (M5)
- [#32](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/32) Owner subscription screen, reminders and hiding after grace (M6)
- [#33](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/33) Recently ordered on the shop page (M6)

**Abdus Samad** (@samad-012)

- [#8](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/8) Mobile OTP login with Firebase into Supabase (M1)
- [#9](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/9) Role-aware landing and Shopping / My shop switch (M1)
- [#12](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/12) Shop list by radius and opening hours, address with map pin (M2)
- [#13](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/13) Shop page tree browsing with search (M2)
- [#17](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/17) Product pickers for size chips and weight steps (M3)
- [#18](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/18) Cart and checkout rules (M3)
- [#19](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/19) Place order with snapshots, deadline and idempotency (M3)
- [#23](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/23) Customer order status, changed-order confirmation and cancel while New (M4)
- [#24](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/24) Firebase web push for sellers and customers (M4)
- [#29](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/29) Super Admin screens for shops, owners, categories, size templates and settings (M5)
- [#30](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/30) Subscription confirmation and Super Admin dashboard (M5)
- [#34](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/34) Delivery settings screen (M6)
- [#35](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/35) Empty and error states and PWA install prompt (M6)

## Decisions

| ADR | Decision | Status |
|---|---|---|
| [ADR-001](docs/decisions/ADR-001-single-nextjs-app-on-supabase.md) | One Next.js app on Supabase and Vercel | Accepted |
| [ADR-002](docs/decisions/ADR-002-mobile-otp-with-firebase.md) | Mobile OTP through Firebase Phone Auth | Accepted |
| [ADR-003](docs/decisions/ADR-003-one-catalogue-tree.md) | One catalogue tree with Mark as category | Accepted |
| [ADR-004](docs/decisions/ADR-004-one-variant-mode-per-product.md) | One variant mode per product | Accepted |
| [ADR-005](docs/decisions/ADR-005-weight-steps-and-ten-percent.md) | Weight steps with ±10% actual weight | Accepted |
| [ADR-006](docs/decisions/ADR-006-manual-accept-with-timeouts.md) | Manual accept with 15 and 10 minute auto-cancel | Accepted |
| [ADR-007](docs/decisions/ADR-007-customer-confirms-changed-orders.md) | Customer confirms changed orders in the app | Accepted |
| [ADR-008](docs/decisions/ADR-008-offline-payment-only.md) | Payment outside the app | Accepted |
| [ADR-009](docs/decisions/ADR-009-roles-owner-staff-presets.md) | Roles: Super Admin, one owner per shop, staff presets | Accepted |
| [ADR-010](docs/decisions/ADR-010-web-push-and-sound.md) | Firebase web push plus in-app sound | Accepted |
| [ADR-011](docs/decisions/ADR-011-radius-with-osm-pins.md) | Delivery radius with OpenStreetMap pins | Accepted |
| [ADR-012](docs/decisions/ADR-012-full-activity-log.md) | Full activity log through database triggers | Accepted |
| [ADR-013](docs/decisions/ADR-013-offline-subscriptions.md) | Offline subscriptions with a 3-day grace period | Accepted |
| [ADR-014](docs/decisions/ADR-014-no-csv-import.md) | Catalogues entered in the app, no CSV import | Accepted |
| [ADR-015](docs/decisions/ADR-015-block-delete-offer-hide.md) | Block deleting non-empty categories; offer Hide | Accepted |
| [ADR-016](docs/decisions/ADR-016-pwa-only.md) | Mobile web app (PWA) only | Accepted |
| [ADR-017](docs/decisions/ADR-017-build-screens-from-components.md) | Build undesigned screens from the design system components | Accepted |
| [ADR-018](docs/decisions/ADR-018-one-agents-md.md) | One AGENTS.md for all AI coding agents | Accepted |
| [ADR-019](docs/decisions/ADR-019-rules-in-database-functions.md) | Catalogue and order rules run as database functions | Proposed |


## Environment variables

Names only. Values live in Vercel; never put them in git, an issue, Slack or a prompt.

**One environment for now:** Production, previews and laptops all use the same Supabase and Firebase projects. Use only test data, and clear it before the first real shop is added ([how](supabase/README.md#test-data)).

**Public:** readable in the browser. The `NEXT_PUBLIC_` prefix is required.

| Name | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase access from the browser, limited by row-level security |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase web config; also used by the Admin SDK on the server |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Web push |
| `NEXT_PUBLIC_SENTRY_DSN` | Error reporting |
| `NEXT_PUBLIC_POSTHOG_KEY` | Analytics |
| `NEXT_PUBLIC_POSTHOG_HOST` | Analytics |

**Secret:** server only. Never add `NEXT_PUBLIC_` to these.

| Name | Used for |
|---|---|
| `SUPABASE_SECRET_KEY` | Server access to Supabase; bypasses row-level security |
| `FIREBASE_CLIENT_EMAIL` | Firebase Admin SDK |
| `FIREBASE_PRIVATE_KEY` | Firebase Admin SDK |
| `DATABASE_WEBHOOK_SECRET` | Checks that webhook calls come from our database. The database needs the same value ([how](supabase/README.md#push-alerts)) |
| `SENTRY_AUTH_TOKEN` | Uploading source maps during the build |
| `SENTRY_ORG` | Sentry organisation slug, for the source map upload (not a secret) |
| `SENTRY_PROJECT` | Sentry project slug, for the source map upload (not a secret) |

After changing a variable in Vercel, redeploy; existing deployments keep the old value.

## Links

- Studio project: [System design studio](https://claude.ai/artifact/U7N7tbtkWMfX7wbK9NNZ2k) (project "Ezyo MVP")
- Build plan: [Ezyo MVP: build plan](https://claude.ai/artifact/QambWP4DpgKWCkNLSc3iXK)
- Board: [Milestones](https://github.com/AbdulMuqtadir916/ezyo-mvp/milestones) (a GitHub Project board could not be created from Claude)
- Slack: [#ezyo-mvp](https://trunkqworkspace.slack.com/archives/C0CUGL9Q9C6) · [#daily-action-items](https://trunkqworkspace.slack.com/archives/C0C8MM0QX9B)
- Claude project: [Ezyo-mvp](https://claude.ai/code/project/chan_01SVFkcbytLDpkz2XGd5nQsg)
