# 06. Security and privacy

Source: studio step 11.

| Area | Control |
|---|---|
| Authentication | Mobile OTP through Firebase Phone Auth; Supabase accepts the Firebase JWT (third-party auth). No passwords. |
| Authorisation | Row-level security on every table, checked against `profiles.is_super_admin`, `shop.owner_user_id` and `staff_member.permissions`. Server actions re-check and return 403. |
| Roles | Super Admin, Owner (all permissions for their shop), Staff (preset + tick boxes), Customer. One phone can be customer and staff. |
| Data isolation | Customers see only non-hidden nodes; a shop sees only its own orders and customers who ordered from it. Editing an id in a URL returns nothing. |
| Personal data | Phone, name and addresses, stored in Supabase Mumbai (India DPDP Act 2023). Shown to a shop only for its own orders. |
| Payments | None in the app. No card or UPI credentials stored; only the method recorded. |
| Secrets | Supabase service key, Firebase admin key and the database webhook secret only in Vercel environment variables, never in the client or the repo. |
| Audit | Activity log trigger on every change: who, what, before, after, shop, time. Staff cannot view it. |
| Abuse | Firebase OTP rate limits; checkout idempotency key; Supabase rate limits on auth. |
