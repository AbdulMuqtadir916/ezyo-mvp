# ADR-006: Manual accept with 15 and 10 minute auto-cancel

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Push alone can be missed and no order should wait forever.

## Decision

Sellers accept by hand. New orders auto-cancel after 15 minutes; changed orders awaiting the customer auto-cancel after 10. Both are admin settings. Shops agree to answer within 10 minutes; Super Admin flags orders waiting over 5.

## Alternatives

_Listed while writing this record._

Auto-accept; no timeout; 10-minute seller timeout now.

## Consequences

Nothing gets stuck. Lower the seller timeout to 10 when the loud alarm ships.
