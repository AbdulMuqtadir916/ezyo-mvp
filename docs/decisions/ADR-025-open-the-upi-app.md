# ADR-025: Open the customer's UPI app to pay

- **Status:** Accepted
- **Date:** 2026-12-28
- **Decider:** abdul

## Context

A customer who chose UPI had to type the shop's UPI ID and the amount into a UPI app ([issue 97](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/97)).

## Decision

On the order page the customer chooses PhonePe, Google Pay or Paytm, and Pay opens that app with the shop's UPI ID, its name, the total and the order number filled in. Android also has "Other UPI app". The money goes straight to the shop, so [ADR-008](ADR-008-offline-payment-only.md) still holds: Ezyo handles no payment.

- Pay shows once the shop has accepted and everything sold by weight is weighed. Before that the total can change.
- The UPI ID, the QR code and Copy UPI ID stay next to it.

## Alternatives

A payment gateway, which confirms payments but needs contracts, fees and refunds; the mobile number of the shop, which abdul keeps as the next step if this does not work well enough.

## Consequences

- **UPI apps can decline it.** In a test on 28 Dec 2026 an app opened with everything filled in, and then declined the payment to a personal UPI ID "for security reasons". A business UPI ID is not tested yet.
- **Ezyo does not learn whether the customer paid.** The shop looks in its own UPI app and records the method at Delivered, as before.
- **A weight can still change after the payment**, while the order is Accepted or Preparing. The customer and the shop settle the difference.
- The link has no payment reference (`tr`). The [UPI specification](https://www.labnol.org/files/linking.pdf) asks for one from businesses, but it is reported to cause trouble with personal UPI IDs.
