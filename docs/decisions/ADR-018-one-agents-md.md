# ADR-018: One AGENTS.md for all AI coding agents

- **Status:** Accepted
- **Date:** 2026-12-22
- **Decider:** abdul

## Context

The developers build with AI coding agents, Claude or Codex. Agents without shared rules would make different choices.

## Decision

Keep the shared rules in AGENTS.md at the repo root. CLAUDE.md imports it with one line. The content is step 14 of the design studio.

## Alternatives

_Listed while writing this record._

Separate instruction files for Claude and Codex.

## Consequences

One file to maintain. It must stay short and change when the design changes.
