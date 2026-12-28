# ADR-008: Payment outside the app

- **Status:** Accepted. Since [ADR-025](ADR-025-open-the-upi-app.md) Ezyo can open the UPI app of the customer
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
