# ADR-005: Weight steps with ±10% actual weight

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

A butcher can't cut 2.37 kg exactly.

## Decision

Customers pick weight from fixed steps between min and max. The seller may set actual weight within ±10% while accepting or packing; totals recalculate. Checkout shows an estimate.

## Alternatives

_Listed while writing this record._

Free-typed weight; seller sets any final amount at delivery.

## Consequences

Fair to both sides; works because payment is offline.
