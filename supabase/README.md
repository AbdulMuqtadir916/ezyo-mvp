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
