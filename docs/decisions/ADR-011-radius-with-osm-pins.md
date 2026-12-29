# ADR-011: Delivery radius with OpenStreetMap pins

- **Status:** Accepted, with the map of Google instead of OpenStreetMap ([ADR-022](ADR-022-google-maps.md))
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Shops deliver themselves within a small area.

## Decision

Shops and customer addresses get a map pin on OpenStreetMap; a shop is shown only within its radius, measured as straight-line distance.

## Alternatives

_Listed while writing this record._

Pincode or locality areas; Google Maps with road distance.

## Consequences

Free and simple; straight-line distance can under-estimate road distance.
