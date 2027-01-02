# Ezyo MVP

A mobile web app where neighbourhood shops list their catalogue and customers order in the app instead of phoning.
Shops deliver themselves and customers pay cash or UPI at the door. Pilot: 10 shops and 100 customers.

**Status:** M8 Launch was due Wed 30 Dec 2026 and is still open, with the steps before it: M7 Test day 0 of 1, M6 Finish and real data 7 of 9, M4 Order loop and M5 Staff, admin and logs one test left each · 14 issues open, 39 closed

## Documents (19)

| File | What it answers | Owner | Last updated |
|---|---|---|---|
| [README.md](README.md) | What Ezyo is, who builds it, where everything is | abdul | 2027-01-02 |
| [docs/01-problem-and-scope.md](docs/01-problem-and-scope.md) | Why we build it, for whom, success metrics, scope, constraints and risks | abdul | 2026-12-27 |
| [docs/02-requirements.md](docs/02-requirements.md) | Journeys, functional requirements, quality targets, acceptance criteria | abdul | 2026-12-29 |
| [docs/03-architecture.md](docs/03-architecture.md) | How the system fits together, capacity, containers, failure points | abdul | 2026-12-27 |
| [docs/04-data-model.md](docs/04-data-model.md) | Tables, relationships, indexes, consistency | abdul | 2026-12-31 |
| [docs/05-api-and-flows.md](docs/05-api-and-flows.md) | API surface, order state machine, sequence and class diagrams | abdul | 2026-12-31 |
| [docs/06-security.md](docs/06-security.md) | Auth, RLS, roles, personal data, secrets | abdul | 2026-12-31 |
| [docs/07-operations.md](docs/07-operations.md) | Environments, reliability, observability, launch runbook, cut order | abdul | 2026-12-22 |
| [docs/08-team-and-plan.md](docs/08-team-and-plan.md) | Team, milestones, update channels | abdul | 2026-12-22 |
| [docs/09-design-system.md](docs/09-design-system.md) | Colours, type, components, screen list, approved colour fixes | abdul | 2026-12-31 |
| [docs/10-catalogue-portal.md](docs/10-catalogue-portal.md) | Design of the Catalogue portal and ready-made lists, built | abdul | 2027-01-01 |
| [docs/11-item-fields.md](docs/11-item-fields.md) | Design of the item fields, such as GST, not built yet | abdul | 2027-01-02 |
| [docs/design.json](docs/design.json) | The studio project, for importing again | abdul | 2026-12-22 |
| [docs/decisions/](docs/decisions/) | 26 decision records (ADRs) | abdul | 2027-01-01 |
| [docs/source/](docs/source/) | The two specs and the design system | abdul | 2026-12-26 |
| [supabase/README.md](supabase/README.md) | How to run the database on your computer, and its tests | Arbaz | 2026-12-24 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Branches, pull requests, issues | abdul | 2026-12-22 |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents (Claude Code, Codex) | abdul | 2026-12-27 |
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
| M1 Foundation | 2026-12-22 | Accounts, schema, RLS, app shell, OTP login | 8 of 8 |
| M2 Catalogue core | 2026-12-23 | Tree API with R1-R9, Add item, radius shop list, shop page | 5 of 5 |
| M3 Catalogue tools and checkout | 2026-12-24 | Manage Products, size templates, product pickers, cart, checkout | 5 of 5 |
| M4 Order loop | 2026-12-25 | Seller and customer order screens, timeouts, web push | 5 of 6 |
| M5 Staff, admin and logs | 2026-12-26 | Staff, activity log, dashboards, Super Admin screens | 5 of 6 |
| M6 Finish and real data | 2026-12-28 | Subscriptions, Recently ordered, delivery settings, PWA, 10 shops loaded | 7 of 9 |
| M7 Test day | 2026-12-29 | Real test orders in every shop | 0 of 1 |
| M8 Launch | 2026-12-30 | Pilot launch with 10 shops and 100 customers | 0 of 1 |

## Work by person

Open issues only.

**Abdul Muqtadir** (@AbdulMuqtadir916)

- [#25](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/25) Run a full order on two phones (M4)
- [#31](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/31) Test push on a real shop Android phone and an iPhone (M5)
- [#36](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/36) Create the 10 pilot shops and get catalogues entered (M6)
- [#37](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/37) Test day: two real orders per shop (M7)
- [#38](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/38) Launch the pilot and start the edge-case log (M8)
- [#97](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/97) Pay button that opens the customer's UPI app with the amount filled in (no milestone)
- [#104](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/104) UPI payments inside Ezyo, confirmed automatically (no milestone)
- [#107](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/107) Prepaid orders: the customer uploads a payment screenshot, the shop confirms it (no milestone)
- [#110](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/110) GST on orders and tax invoices (no milestone)

**Arbaz** (@arbaztrunkq)

- [#86](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/86) Research and plan delivery partners (M6)
- [#114](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/114) Borzo delivery: approve the complete order, payment and rider flow; implementation and rollout (no milestone)

**Abdus Samad** (@samad-012)

- [#95](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/95) Catalogue portal: shop categories and ready-made items, starting with meat (no milestone)
- [#108](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/108) Item fields set by the admin, optional or mandatory, starting with GST (no milestone)
- [#109](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/109) Grocery list: choose a source and import about 25,000 items (no milestone)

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
| [ADR-021](docs/decisions/ADR-021-look-around-without-signing-in.md) | Look around without signing in; log in to order | Accepted |
| [ADR-022](docs/decisions/ADR-022-google-maps.md) | Google Maps for the map, the search and the address | Accepted |
| [ADR-026](docs/decisions/ADR-026-pay-to-a-phone-number.md) | Pay the shop by phone number, UPI ID or QR code | Accepted |
| [ADR-028](docs/decisions/ADR-028-shops-start-from-ezyo-lists.md) | Shops start from Ezyo's ready-made lists | Accepted |
| [ADR-029](docs/decisions/ADR-029-item-fields-in-rows.md) | Item fields are data, and their values are rows | Proposed |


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
| `NEXT_PUBLIC_GOOGLE_MAPS_KEY` | Map and address search. Limited to our websites and three services in the Google Cloud console ([ADR-022](docs/decisions/ADR-022-google-maps.md)) |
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
