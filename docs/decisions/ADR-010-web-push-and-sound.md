# ADR-010: Firebase web push plus in-app sound

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Sellers must notice new orders on shared phones; native apps are out of scope.

## Decision

Firebase web push to sellers and customers, plus a sound while the orders screen is open. No loud repeating alarm, SMS or WhatsApp fallback in the MVP.

## Alternatives

_Listed while writing this record._

Realtime + browser notification only; native push.

## Consequences

iPhone push needs the app on the home screen; test on real shop phones.
