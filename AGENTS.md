# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex) working on Ezyo MVP.

Neighbourhood shops list their catalogue; customers order in a mobile web app; shops deliver and get paid cash or UPI at the door. Pilot: 10 shops, 100 customers, launch Wed 30 Dec 2026.

## Read before writing code

Read only what your task needs, in this order:

1. The GitHub issue you were given: its "Done when" list is the target.
2. `docs/source/developer-spec-catalogue-orders.md` and `docs/source/EZYO_MVP_PLAN.md`: they decide catalogue, variants, orders, delivery and staff permissions.
3. The design document linked in the issue: `docs/04-data-model.md` for tables, `docs/05-api-and-flows.md` for endpoints and order states, `docs/06-security.md` for access rules.
4. `docs/09-design-system.md` for any screen. Its approved colour fixes win over `docs/source/design-system.md`.
5. `docs/decisions/` for why something was chosen. Do not reverse a decision in code.

If two documents disagree and the lines above do not settle it, stop and ask the person you work for.

## Stack and commands

- One Next.js app (App Router, TypeScript): `/` customer, `/shop` seller, `/admin` Super Admin.
- Tailwind and shadcn/ui, themed with the Ezyo tokens.
- Supabase in Mumbai: Postgres, row-level security, Realtime, Storage, pg_cron.
- Firebase: phone OTP login and web push. Google Maps for the map and addresses. Sentry and PostHog. Hosted on Vercel.

Commands (Node 26, npm):

| Task | Command |
| --- | --- |
| Install | `npm ci` |
| Run at http://localhost:3000 | `npm run dev` |
| Type check | `npm run typecheck` |
| Lint | `npm run lint` |
| Test | `npm test` |
| Production build | `npm run build` |

The app runs without any environment variables; Sentry and PostHog then stay off. This Next.js version is newer than most training data: read the matching guide in `node_modules/next/dist/docs/` before using a Next.js API.

## Rules the code must follow

**Data and money**
- Every id is a UUID. Money is an integer in paise, never a decimal.
- The server works out every price, fee and total from the database. Never trust an amount sent by the browser.
- Order lines keep a copy of the item name and price from the moment of ordering.
- Placing an order needs an idempotency key, so a double tap makes one order.

**Access**
- Every table has row-level security, added in the same migration that creates the table.
- Server code checks the permission again and returns 403 when it is missing. Hiding a button is not a permission check.
- A shop sees only its own orders, and only the customers who ordered from it.

**Catalogue and orders**
- Rules R1 to R9 are enforced on the server and return the error messages from the spec.
- Orders move only along the states in `docs/05-api-and-flows.md`. Each change writes its `order_event` row in the same transaction.
- Timeouts come from `app_setting` (15 and 10 minutes) and are enforced by the database job, not the browser.
- Actual weight stays within 10% above or below the ordered weight.
- A failed push never undoes or blocks an order change.

**Screens**
- Design for a 390px wide phone first. Use the design tokens, never raw colour values.
- Screens marked "Build from components" have no mock-up: build them from the components listed in `docs/09-design-system.md`. Do not invent new colours, fonts or component styles.
- Every screen follows "Light theme" in `docs/09-design-system.md`, also at tablet and computer width.
- Every screen has loading, empty and error states.

## Never do, and ask first

**Never**
- Push to `main`, force-push, or merge or approve a pull request. abdul reviews every one.
- Put a key, password or token in code, a commit, an issue or a prompt. Secrets live only in Vercel environment variables. The Supabase service key and Firebase admin key never reach the browser.
- Run commands against the production database. It holds real shops and customers. Only a migration of an approved pull request goes there, and only after abdul says yes to that one. You may apply migration files from the repo and load test data in the development database. Ask before resetting it or dropping anything. Check which project the Supabase CLI is linked to before every `--remote` command.
- Use real customer phone numbers and addresses as test data.
- Edit a migration that has already been applied. Add a new one.
- Turn off row-level security, a type check or a test to make something pass.
- Build anything on the "Out of scope for MVP" list in `docs/source/EZYO_MVP_PLAN.md`.

**Ask the person you work for first**
- Adding a new package or outside service.
- Changing a table, an API or an order state that the docs already define.
- Changing files in an area someone else owns (see the table below), unless your issue covers it.
- Deleting data or files you did not create.

## How to work on a task

1. Take one issue at a time. Read it, then say your plan in a few lines before writing code.
2. Create a branch from the latest `main`: `<type>/<issue-number>-<short-slug>`, for example `feat/10-tree-api`.
3. Keep the change to that issue. Note other problems you find; do not fix them in the same branch.
4. Write tests for server rules: permissions, R1 to R9, totals and order states.
5. Run the checks and report real results. If something fails or was not tested, say so.
6. Show the person the diff. They read it before the pull request opens, and they own the code.
7. Open the pull request with `Closes #<issue-number>`, what changed, how it was tested and anything left undone.

A task is done when every "Done when" box in the issue is true, the checks pass, and the screen has been tried at 390px.

If the docs change because of your work, update them in the same pull request.

## Who owns what

| Person | Areas | GitHub login |
| --- | --- | --- |
| Abdul Muqtadir | ops, launch, testing | AbdulMuqtadir916 |
| Arbaz | database, catalogue, seller, orders (server) | arbaztrunkq |
| Abdus Samad | auth, customer, admin, notifications | samad-012 |
| Field member | shops |  |
