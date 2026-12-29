# ADR-027: Riders of several delivery partners, paid by the shop or the customer

- **Status:** Proposed
- **Date:** 2026-12-29
- **Decider:** abdul

## Context

Shops deliver with their own people. Some have nobody to send, so they need a rider they can book in the app. The research about partners is in [pull request 96](https://github.com/AbdulMuqtadir916/ezyo-mvp/pull/96), with Borzo first. The questions about one account and about cash are in [issue 103](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/103).

Shops should not have to open an account anywhere, and Ezyo should not pay for rides or keep money in the wallet of a partner.

## Decision

- **One Ezyo account at each partner**, for all shops.
- **Ezyo pays for no ride.** The rider is paid by the shop in cash at the pick-up (Borzo), or by the customer at the door (Shiprocket Quick).
- **Only for orders paid by UPI.** The customer pays the shop first, and the seller confirms it. Cash orders stay with the shop's own people, so that no rider ever carries the money of a shop.
- **When the customer pays the rider, the shop's delivery fee comes off the total**, so that nobody pays twice for the way. It goes back on when no rider brings the order.
- **All partners do the same things behind one interface** (`src/lib/riders/partner.ts`), so that another one is one more file. With several, the shop sees the prices side by side and picks.
- **The Super Admin switches on each partner and each shop.** Everything starts switched off. Shiprocket Quick can't be switched on before its login is on the server.

## Alternatives

- **An account for every shop:** each shop would have to sign up, prove who it is and pay in money first.
- **Ezyo pays and the shops pay Ezyo back:** Ezyo would lend money, collect it and check bills.
- **Riders who collect the price of the goods:** needs contracts about paying it out, and a shop would wait for its money.

## Consequences

- Borzo has to allow cash for a business account that books for many shops. Until it says yes, no real rider can be booked.
- The shop needs cash at the door of the shop, and pays more when the rider waits longer than 15 minutes.
- Nobody but the seller knows whether the customer has paid. [Issue 104](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/104) could change that later.
- A partner gets the customer's address and phone number, and the shop's name, address and phone number. The [privacy page](https://ezyo-mvp.vercel.app/privacy) says so without naming one.
- Shiprocket Quick is written from its guide and was never tried for real. Still open are whether it wants a minimum balance although the customer pays, what kinds of goods it accepts, and how many riders it has in Hyderabad.
