# ADR-010: Firebase web push plus in-app sound

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Sellers must notice new orders on shared phones; native apps are out of scope.

## Decision

Firebase web push to sellers and customers. While Ezyo is open, a new order shows a pop-up with a short sound on every page instead. No loud repeating alarm, SMS or WhatsApp fallback in the MVP.

Changed on 25 Dec 2026: before, there was only a sound, and only on the orders screen. A seller who was shopping, or who had blocked notifications, missed the order.

Changed on 26 Dec 2026: the sound is one of our own, and people pick theirs in Profile. A shop starts with the order alarm, because a mild sound gets lost in a busy shop: it rings like a telephone for almost three seconds when an order comes in. Orders that come in together ring once, and one that comes in while it rings starts it again. The sounds are notes in the code (`src/lib/sounds.ts`) and not files, so nobody else has a right to them and nothing has to load. The choice stays on the phone and not in the account, because it depends on where that phone is. A push notification of a web app can't bring a sound, so with Ezyo closed the phone plays its own.

## Alternatives

_Listed while writing this record._

Realtime + browser notification only; native push.

## Consequences

iPhone push needs the app on the home screen; test on real shop phones.
