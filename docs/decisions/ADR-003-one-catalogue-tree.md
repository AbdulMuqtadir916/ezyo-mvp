# ADR-003: One catalogue tree with Mark as category

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Shops range from a mutton shop to clothing with deep sections.

## Decision

Every item is a node; "Mark as category?" decides its type. Rules R1 to R9 enforced on the server, depth up to 5, categories never mix categories and products.

## Alternatives

_Listed while writing this record._

Fixed two-level categories; separate category and product flows.

## Consequences

One recursive rule; customers need search and Recently ordered because trees can be deep.
