# ADR-020: Address search with Photon

- **Status:** Replaced by [ADR-022](ADR-022-google-maps.md)
- **Date:** 2026-12-25
- **Decider:** abdul

## Context

People had to find their building on the map and type the whole address themselves.

## Decision

The map has a search, and the street and area are filled in from the pin. Both ask Photon (photon.komoot.io), a free service on the data of OpenStreetMap, from the browser.

## Alternatives

Nominatim, whose rules do not allow search while typing; Google Places, which needs a paid account; no search.

## Consequences

Free and without a key. Photon gets the words typed or the place of the pin, but no name, number or account. It promises no uptime and slows down heavy use, so the app also works without it: the map and typing stay. The address in `src/lib/places.ts` can point to our own copy later.
