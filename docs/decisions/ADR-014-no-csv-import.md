# ADR-014: Catalogues entered in the app, no CSV import

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul
- **Changed by:** [ADR-028](ADR-028-shops-start-from-ezyo-lists.md) (proposed): shops start from Ezyo's lists. Shops still get no import of their own.

## Context

The data model is a tree with variants, not a flat products table.

## Decision

Owners enter their top 30 to 50 items in the app, helped by the field member during training.

## Alternatives

_Listed while writing this record._

CSV import into a products table.

## Consequences

No import tooling to build; catalogue entry is the field member's critical path.
