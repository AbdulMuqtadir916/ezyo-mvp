# ADR-002: Mobile OTP through Firebase Phone Auth

- **Status:** Accepted
- **Date:** 2026-12-21
- **Decider:** abdul

## Context

Shop owners and customers expect phone login; Indian SMS needs DLT registration if sent directly.

## Decision

Use Firebase Phone Auth and accept its JWT in Supabase through third-party auth. No passwords, no invites; open sign-up.

## Alternatives

_Listed while writing this record._

Supabase SMS with an Indian provider (needs DLT); passwords with invite links.

## Consequences

Google sends the SMS, so no DLT; must test delivery on Jio, Airtel and Vi; may need the Blaze plan.
