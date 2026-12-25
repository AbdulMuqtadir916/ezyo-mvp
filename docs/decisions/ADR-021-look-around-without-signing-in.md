# ADR-021: Look around without signing in

- **Status:** Proposed, waiting for abdul
- **Date:** 2026-12-25
- **Decider:** abdul

## Context

People had to sign in with a code from an SMS and save an address before they saw a single shop.

## Decision

Anyone can choose a place, see the shops that deliver there and what they sell, and fill a cart with its total. Signing in and the rest of the address come with the order.

## Alternatives

Signing in first, as before; showing only the shops, and their products after signing in.

## Consequences

Anyone can copy the catalogue and the prices, and can work out where a shop is from the distances. There is no limit on the number of requests. People, addresses, orders and everything else stay closed: [Security](../06-security.md#without-signing-in) lists what is open, and a test checks every table and function.
