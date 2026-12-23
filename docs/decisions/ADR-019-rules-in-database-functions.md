# ADR-019: Catalogue and order rules run as database functions

- **Status:** Proposed
- **Date:** 2026-12-22
- **Decider:** abdul

## Context

Rules R1 to R9, order totals and order states must hold on the server. A logged-in browser can also reach the Supabase API directly, so rules that live only in Next.js code can be skipped. Several rules change more than one table, and supabase-js cannot run several statements in one transaction.

## Decision

Nobody can write to the catalogue and order tables directly. The app calls Postgres functions as the logged-in user. Each function checks the permission, locks what it is about to change, checks the rules, and writes in one transaction. Next.js server actions stay thin: they check the input and call the function.

## Alternatives

Rules in Next.js with the Supabase secret key, which would need the same care with permissions in every action and one more secret in play. A direct Postgres connection from Next.js, which would need a new package and a connection pooler.

## Consequences

A rule holds whoever calls it. Rules are tested with `supabase test db`, without the app. Changing a rule takes a migration. Supabase's advisor lists these functions as "security definer" functions that logged-in users can call; that is intended.
