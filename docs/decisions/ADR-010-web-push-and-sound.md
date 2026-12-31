# ADR-010: Firebase web push plus in-app sound

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Sellers must notice new orders on shared phones; native apps are out of scope.

## Decision

Firebase web push to sellers and customers. While Ezyo is open, a pop-up with a short sound on every page tells it instead: a new order to the shop, and a change of the shop to the customer. No loud repeating alarm, SMS or WhatsApp fallback in the MVP.

Changed on 25 Dec 2026: before, there was only a sound, and only on the orders screen. A seller who was shopping, or who had blocked notifications, missed the order.

Changed on 26 Dec 2026: the sound is one of our own, and people pick theirs in Profile. A shop starts with the order alarm, because a mild sound gets lost in a busy shop: it rings like a telephone for almost three seconds when an order comes in. Orders that come in together ring once, and one that comes in while it rings starts it again. The sounds are notes in the code (`src/lib/sounds.ts`) and not files, so nobody else has a right to them and nothing has to load. The choice stays on the phone and not in the account, because it depends on where that phone is. A push notification of a web app can't bring a sound, so with Ezyo closed the phone plays its own.

Changed on 26 Dec 2026: customers get the pop-up and the sound too, when the shop did something with their order. Before, only a notification told them, and only those who had allowed it. Their sound is a softer one, with a choice of its own.

### Proposed amendment (awaiting abdul's approval)

The order alarm becomes stronger, because the telephone was too mild. Two steel bells ring hard and fast for about eight seconds. Shops can also choose an eight-second electronic siren with four rising and falling pitches. Both are made by Ezyo with Web Audio oscillators, so they play immediately and have no recording to load. A tap in Ezyo after the first second stops an order sound, and it still ends by itself. How loud it gets depends on the volume of the phone. Test both on real shop phones before accepting this amendment.

## Alternatives

_Listed while writing this record._

Realtime + browser notification only; native push.

## Consequences

iPhone push needs the app on the home screen; test on real shop phones.
