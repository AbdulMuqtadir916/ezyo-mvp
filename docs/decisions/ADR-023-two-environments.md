# ADR-023: Two environments, development and production

- **Status:** Accepted
- **Date:** 2026-12-28
- **Decider:** abdul

## Context

Until now the live site, the previews and the laptops all used one Supabase and one Firebase project, full of test data. The first real shop comes in on 28 Dec 2026. The test phone numbers are public in this repository, and one of them is a Super Admin.

## Decision

There are two environments, each with its own Supabase project and its own Firebase project. The current projects become **development** and keep the test data. New, empty projects become **production**. The one Vercel project serves both: its Production variables point to production, its Preview and Development variables to development.

## Alternatives

_Listed while writing this record._

Emptying the shared database and going on with one environment. Every later test would then touch real shops and customers.

## Consequences

- Nothing has to be deleted: the test data stays in development.
- Every migration is applied twice, to development first. See [07-operations.md](../07-operations.md).
- People, shops and logins are not copied. Everyone logs in again in production, and the first Super Admin is made by hand.
- Previews are behind the Vercel login, so the development database cannot call them and sends no push alerts.
