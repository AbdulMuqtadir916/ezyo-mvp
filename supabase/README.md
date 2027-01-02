# Database

Tables, access rules, triggers and tests. The design is in [docs/04-data-model.md](../docs/04-data-model.md).

You need Docker running and Node. The first start downloads about 1.3 GB.

| Command | What it does |
|---|---|
| `npx supabase@3.7.0 db start` | Starts the local database |
| `npx supabase@3.7.0 start` | Starts the database with everything around it. The order screen needs this for its live updates |
| `npx supabase@3.7.0 db reset` | Rebuilds the local database from empty: every migration, then `seed.sql` |
| `npx supabase@3.7.0 test db` | Runs the tests in `tests/` |
| `npx supabase@3.7.0 migration new <name>` | Makes the next migration file |

Never edit a migration that has been applied to development or production. Add a new one.

These commands touch only your computer. To apply migrations to the development database, run `npx supabase@3.7.0 login` and `npx supabase@3.7.0 link` once, then `npx supabase@3.7.0 db push --remote`. Add `--dry-run` to see what it would do, and `--include-seed` to load the test data as well.

Stay linked to development. For production, link to it, push the migration that abdul said yes to, and link back to development right after. Never use `--include-seed` there.

## Setting up production

The current Supabase and Firebase projects become development. Production gets new ones. The live site keeps running on the old projects until step 6.

1. **Supabase:** make a project in Mumbai. Link to it, run `db push --remote --dry-run`, then `db push --remote`, without `--include-seed`. Link back to development.
2. **Firebase:** make a project on the Blaze plan. Turn on Phone sign-in, allow SMS only to India, add the live address to the authorised domains, and make a web app, a Web Push key and a service account key. Add no test phone numbers.
3. **Connect them:** in the new Supabase project, add the new Firebase project under third-party auth. Without this, login works but every page stays empty.
4. **Vercel:** limit the current value of every `SUPABASE`, `FIREBASE` and `DATABASE_WEBHOOK_SECRET` variable to Preview and Development. Add the new values for Production only, with a new webhook secret.
5. **Vault:** put `push_url` and `push_secret` into the new database ([Push alerts](#push-alerts)).
6. **Redeploy** production in Vercel, so that it takes the new values. Then remove `push_url` and `push_secret` from the development database, because they point to the live site.
7. **First Super Admin:** see [below](#the-first-super-admin). Then put Ezyo's own UPI ID into `ezyo_upi_id` in the table `app_setting`. The one from the migration is made up.
8. **Check** on two phones: login with a real SMS, an order, and the alert. The test numbers must not be able to log in on the live site.

## Push alerts

After every change of an order, the database calls the app, and the app sends the push alerts. It finds the address and the secret in the Vault. Until both are there, no alerts are sent and everything else works.

Do this once in production, in the SQL editor of Supabase. Never put the secret in a file:

```sql
select vault.create_secret('https://ezyo-mvp.vercel.app/api/hooks/order-event', 'push_url');
select vault.create_secret('<the value of DATABASE_WEBHOOK_SECRET in Vercel>', 'push_secret');
```

To see why alerts do not arrive: `select status_code, error_msg, created from net._http_response order by id desc limit 10;`. A 401 means that the two secrets differ.

## Test data

Only for development and laptops, never for production. `seed.sql` has two shops with products in all three variant modes, and eight people. The phone numbers are fictional. Firebase lets each one log in with a fixed code instead of an SMS.

| Phone number | Who |
|---|---|
| +1 650 555 0100 | Super Admin |
| +1 650 555 0101 | Owner of Fresh Basket |
| +1 650 555 0102 | Owner of Style Corner |
| +1 650 555 0103 | Order handler, Fresh Basket |
| +1 650 555 0104 | Catalogue manager, Fresh Basket |
| +1 650 555 0105 | Manager, Style Corner |
| +1 650 555 0106 | Customer |
| +1 650 555 0107 | Customer with a second address too far away to deliver to |

The codes are set in Firebase, under the test numbers for phone sign-in. Give every number its own random code, never one like 123456: anyone can read the numbers here, so the code is all that protects the Super Admin. This repository is public, so never write a code here, in an issue or in a prompt.

Fresh Basket is open all day. Style Corner has a lunch break and is closed on Sundays.

## The first Super Admin

Only a Super Admin can add shops, and no screen can make one. In an empty database, do this:

1. The person logs in to the app with their own number.
2. Run this in the SQL editor of the Supabase dashboard, with that number:

   ```sql
   update public.profiles set is_super_admin = true
   where phone = '+91XXXXXXXXXX' returning phone;
   ```

3. Check that it shows one row. No row means that nobody has logged in with that number.

Log in first, so that a typing mistake finds nobody instead of making a stranger Super Admin. Never write the real number here, in an issue or in a prompt.
