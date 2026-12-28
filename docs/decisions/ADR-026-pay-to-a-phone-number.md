# ADR-026: Pay the shop by phone number, UPI ID or QR code

- **Status:** Accepted
- **Date:** 2026-12-28
- **Decider:** abdul

## Context

The Pay button of [ADR-025](ADR-025-open-the-upi-app.md) opened the UPI app, but the app declined the payment "for security reasons", in the tests and in the live app. The message says to use a mobile number, a UPI ID or a QR code instead ([issue 97](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/97)).

## Decision

A shop that takes UPI gives at least one of: a phone number, a UPI ID, a QR code. The customer sees them on the order, with the total and a Copy button for the number and the ID, and pays in their own UPI app. The Pay button that started a payment is gone.

- They show once the shop has accepted and everything sold by weight is weighed. Before that the total can change. The checkout only says so.
- Pay, next to the phone number, only copies the number and opens PhonePe, Google Pay or Paytm. The customer pastes the number and enters the total. A link with the number or the total in it would be a payment link again, which the apps decline.
- The number is separate from the one the owner logs in with, because a shop can take payments on another phone.

## Alternatives

A payment gateway, where Pay would work and Ezyo would know who paid, but which needs contracts, fees and refunds.

## Consequences

- The customer types the amount, so a wrong amount is possible. The shop looks in its own UPI app and records the method at Delivered, as before ([ADR-008](ADR-008-offline-payment-only.md)).
- **Opening an app without a payment is not documented by the apps.** When Android can't do it, it shows the app on Google Play, which has an Open button. An iPhone shows an error when the app is not installed. Copy always works.
- The number has to be registered with a UPI app. Ezyo cannot check that.
- Customers can see the number, and so can anyone signed in who asks the database for it, like the UPI ID.
