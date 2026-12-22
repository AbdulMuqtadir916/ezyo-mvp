# ADR-007: Customer confirms changed orders in the app

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Shops often run out of an item after an order arrives.

## Decision

The seller removes unavailable lines (and by default marks them out of stock); the order goes to Awaiting customer with the new total; the customer confirms or cancels within 10 minutes.

## Alternatives

_Listed while writing this record._

Handle partial orders by phone; let the seller change quantities or substitute.

## Consequences

Customer stays in control; no chat needed; phone is only a fallback.
