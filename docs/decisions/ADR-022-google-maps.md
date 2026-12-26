# ADR-022: Google Maps for the map, the search and the address

- **Status:** Accepted
- **Date:** 2026-12-27
- **Decider:** abdul

## Context

Photon (ADR-020) does not know many colonies and buildings in Hyderabad, and it stops answering someone who types a lot ([issue 89](https://github.com/AbdulMuqtadir916/ezyo-mvp/issues/89)). Ezyo has a paid Google Maps account now.

## Decision

The map, the search and the address at the pin come from Google Maps, asked from the browser. This replaces ADR-020 and the map of ADR-011. A shop is still shown within its radius, in a straight line.

- The search gives places in India, those near the map first. Where the chosen place is, and its address, comes from a second question, because only that answer may be saved.
- Shops see how far they deliver as a circle on a map.

## Alternatives

Photon or Geoapify, which are free but use the data of OpenStreetMap; Ola Maps, whose terms do not say whether an address may be saved; a map of someone else with Google's search, which Google does not allow.

## Consequences

- **It costs money.** Every map that is opened, every search while typing and every address is one request. Moving the map is free, but where it stops, the app looks up the address, except in the delivery settings of a shop. 100 customers cost about $8 a month at Google's prices for India and $25 elsewhere, and nothing while the free amount lasts. A daily limit for each service in the Google Cloud console caps the bill.
- **Google can fail**, or the daily limit can be reached. Then "Use my current location" and typing the address still work.
- **What may be saved:** the position and the address of the second question. Names from the search are only shown, with "Google Maps" under them.
- **Google learns** the words typed and the place of the pin, but no name, number or account.
- **Landmarks near an address** would help shops, but Google has them only in the test version of its map, which is not meant for real customers.
- **The key is public**, because the browser needs it. In the Google Cloud console it is limited to our websites and to the Maps JavaScript, Places (New) and Geocoding APIs. The preview of a pull request needs its own address in that list, or its map stays empty.
- **Ezyo needs public terms and a privacy policy** that name Google Maps and link to Google's own. That is the page `/privacy`.
