# ADR-024: Riders from a delivery partner, Borzo first

- **Status:** Proposed
- **Date:** 2026-12-28
- **Decider:** abdul

## Context

Shops deliver themselves. A shop should also be able to hand an order to a delivery partner ([issue 86](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/86)). The comparison of the partners and the plan are in [docs/10](../10-delivery-partners.md). Ezyo is for every kind of shop, in and around Hyderabad, so a partner has to work in the whole city and take many kinds of goods. The launch does not wait for this.

## Decision

- **Borzo is the first partner**, once it confirms two things in writing: which goods our shops may send, fresh goods included, and that an app with many shops may use its service. We ask Adloggs and Prorouting the same questions on the same day. If Borzo refuses one of the two or does not answer within a week, Adloggs comes first for all shops, or Prorouting if Adloggs cannot show the price before booking.
- **Riders are switched on per kind of shop**, once the partner has confirmed its goods. All other shops go on delivering themselves.
- **The shop books the rider with a tap**, after seeing the price of that moment. Ezyo never books by itself.
- **The shop pays the rider**, and the extra charges for waiting, cancelling late and the way back. The customer pays the delivery fee from the checkout, as today.
- **Each shop gets a store account** under Ezyo's main account at Borzo, so that Borzo bills the shop itself. If Borzo does not offer that, Ezyo pays the extra charges and settles them with the shop once a month, outside the app.
- **At first only orders paid by UPI** get a rider, after the shop confirms that the money has arrived.
- **Ezyo talks to the partner in one place**, so that a second one fits in without changing orders or screens.

## Alternatives

One service for several couriers from the start (Adloggs, Prorouting), whose prices come only on request; Shiprocket Quick, which has no test environment and needs a wallet and more customer data; Porter, which cannot collect cash; a connection of our own to each partner; Ezyo booking by itself; the customer paying the real price of the rider.

## Consequences

- **It costs the shop money.** In four checks a rider cost ₹50 to ₹59 for up to 2 km and ₹80 to ₹94 for 5 km. It can be more at busy times, and how much more is not known. What the delivery fee does not cover is the shop's cost.
- **With one account for all, one unpaid charge can stop every shop.** By Borzo's terms an account that owes money cannot book again until it has paid. So each shop should have its own, or Ezyo pays at once.
- **The name on the account matters.** By Borzo's terms a company gives its papers and pays the 5% GST on each rider itself.
- **Starting with Adloggs instead means paying in advance.** Its wallet is filled before the first booking, and Ezyo handles no payments, so each shop would need its own.
- **Medical shops wait for an answer about the law.** A licensed chemist may deliver medicines to the door under conditions, but the rules for orders through an app are not settled.
- **A rider is not guaranteed.** When none is found in time, the shop delivers itself, tries again or cancels the order.
- **Orders with cash stay with the shop** until a partner can send the cash straight to it. No money passes through Ezyo ([ADR-008](ADR-008-offline-payment-only.md)).
- **A delivery company gets the phone number and the address** of a customer when a shop books a rider. The page `/privacy` has to say so before the first real booking.
- **One new step for orders:** from Out for delivery to Cancelled, when the goods come back.
- **Self pickup comes first** ([issue 85](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/85)), because it changes the same database functions.
