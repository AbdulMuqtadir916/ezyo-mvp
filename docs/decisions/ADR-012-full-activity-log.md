# ADR-012: Full activity log through database triggers

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

abdul wants to see every change during the pilot.

## Decision

Triggers record who, what, before, after, shop and time on every change. Owners see their shop's log, Super Admin sees all, staff see none. View-only, no export.

## Alternatives

_Listed while writing this record._

Log only orders; application-level logging.

## Consequences

Complete audit with little app code; more rows to store.
