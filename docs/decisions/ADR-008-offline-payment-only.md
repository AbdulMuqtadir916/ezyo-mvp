# ADR-008: Payment outside the app

- **Status:** Accepted. [ADR-026](ADR-026-pay-to-a-phone-number.md) says how customers pay with UPI
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

A payment gateway, refunds and settlements would not fit the pilot.

## Decision

Customers pay cash or UPI directly to the shop. The seller records the method when marking Delivered.

## Alternatives

_Listed while writing this record._

In-app UPI or card payments.

## Consequences

No PCI scope, no refunds; reports rely on what sellers record.
