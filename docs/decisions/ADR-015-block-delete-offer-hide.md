# ADR-015: Block deleting non-empty categories; offer Hide

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Deleting a branch of the tree by accident loses a lot of work.

## Decision

Categories with children cannot be deleted; Hide hides the whole subtree and unhiding restores the previous state.

## Alternatives

_Listed while writing this record._

Cascade delete with confirmation.

## Consequences

Safer catalogues; sellers must empty a category to delete it.
