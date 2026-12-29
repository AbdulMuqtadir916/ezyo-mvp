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

Never edit a migration that has been applied to the shared database. Add a new one.

These commands touch only your computer. To apply merged migrations to the shared database, run `npx supabase@3.7.0 login` and `npx supabase@3.7.0 link` once, then `npx supabase@3.7.0 db push --remote`. Add `--dry-run` to see what it would do, and `--include-seed` to load the test data as well.

## Push alerts

After every change of an order, the database calls the app, and the app sends the push alerts. It finds the address and the secret in the Vault. Until both are there, no alerts are sent and everything else works.

Do this once, in the SQL editor of Supabase. Never put the secret in a file:

```sql
select vault.create_secret('https://ezyo-mvp.vercel.app/api/hooks/order-event', 'push_url');
select vault.create_secret('<the value of DATABASE_WEBHOOK_SECRET in Vercel>', 'push_secret');
```

To see why alerts do not arrive: `select status_code, error_msg, created from net._http_response order by id desc limit 10;`. A 401 means that the two secrets differ.

Riders of a delivery partner need nothing more here. While one is booked, the database calls `/api/hooks/rides` at the same address every minute, with the same secret.

## Test data

`seed.sql` has two shops with products in all three variant modes, and eight people. The phone numbers are fictional. Firebase lets each one log in with a fixed code instead of an SMS.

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

**Before the first real shop is added ([#36](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/36)), all of this has to go**, because the first person is a Super Admin:

1. Rebuild the shared database from empty, without the test data (`--no-seed`). Ask abdul first, it deletes everything. Deleting single people does not work: shops, orders and the log point at them. The shop categories and size templates come back by themselves, because a migration adds them.
2. Delete the test numbers in Firebase.
3. Make the first real Super Admin.
4. Put Ezyo's own UPI ID into `ezyo_upi_id` in the table `app_setting`. The one from the migration is made up, so a shop cannot pay to it.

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
