# ADR-008: Payment outside the app

- **Status:** Accepted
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

**No button that opens a UPI app with the amount filled in** ([issue 97](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/97)). In tests on real phones on 28 Dec 2026, no payment from such a link went through: PhonePe refused a personal and a business UPI ID "for security reasons", and Google Pay refused a personal one with a message about the bank limit. Pasting the UPI ID in PhonePe works. So customers copy the UPI ID or scan the QR code, and enter the total themselves.
