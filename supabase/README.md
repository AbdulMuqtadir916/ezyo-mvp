# Database

Tables, access rules, triggers and tests. The design is in [docs/04-data-model.md](../docs/04-data-model.md).

You need Docker running and Node. The first start downloads about 1.3 GB.

| Command | What it does |
|---|---|
| `npx supabase@3.7.0 db start` | Starts the local database |
| `npx supabase@3.7.0 db reset` | Rebuilds the local database from empty: every migration, then `seed.sql` |
| `npx supabase@3.7.0 test db` | Runs the tests in `tests/` |
| `npx supabase@3.7.0 migration new <name>` | Makes the next migration file |

Never edit a migration that has been applied to the shared database. Add a new one.

These commands touch only your computer. To apply merged migrations to the shared database, run `npx supabase@3.7.0 login` and `npx supabase@3.7.0 link` once, then `npx supabase@3.7.0 db push --remote`. Add `--dry-run` to see what it would do, and `--include-seed` to load the test data as well.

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

The codes are set in Firebase, under the test numbers for phone sign-in. This repository is public, so never write a code here, in an issue or in a prompt.

Fresh Basket is open all day. Style Corner has a lunch break and is closed on Sundays.

**Before launch, all of this has to go**, because the first person is a Super Admin:

- Rebuild the shared database from empty, without the test data. Ask abdul first, it deletes everything. Deleting single people does not work: shops, orders and the log point at them.
- Delete the test numbers in Firebase.
