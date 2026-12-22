# ADR-001: One Next.js app on Supabase and Vercel

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Two developers have 6 build days for a 10-shop pilot. The older design was microservices with Kong and Redis.

## Decision

Build one Next.js (App Router) app with `/`, `/shop` and `/admin` route groups on Supabase (Mumbai) and Vercel. Use row-level security instead of a separate API service.

## Alternatives

_Listed while writing this record._

Microservices (Kong, Redis, S3) from the older technical design; a separate Node API + React app.

## Consequences

Fast to build and deploy; one repo, one database. V1 may split into services once pilot load and edge cases are known.
