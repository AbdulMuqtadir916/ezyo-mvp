# ADR-010: Firebase web push plus in-app sound

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Sellers must notice new orders on shared phones; native apps are out of scope.

## Decision

Firebase web push to sellers and customers. While Ezyo is open, a new order shows a pop-up with a short sound on every page instead. No loud repeating alarm, SMS or WhatsApp fallback in the MVP.

Changed on 25 Dec 2026: before, there was only a sound, and only on the orders screen. A seller who was shopping, or who had blocked notifications, missed the order.

## Alternatives

_Listed while writing this record._

Realtime + browser notification only; native push.

## Consequences

iPhone push needs the app on the home screen; test on real shop phones.
