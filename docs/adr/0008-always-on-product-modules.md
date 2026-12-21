# ADR-0008: Always-on product modules

- **Status:** Accepted
- **Date:** 2026-12-20
- **Scope:** Multi-tenancy, billing, administration, localization, and realtime

## Context

The API and web app exposed matching environment flags for product capabilities that the starter always ships and expects to use. Keeping those flags created branches for unsupported single-store or feature-hidden modes, duplicated environment configuration between server and browser, and allowed the UI and API to disagree about which routes existed.

## Decision

1. Multi-store tenancy, billing, platform administration, localization, and realtime are always included in the application. Their API routes and frontend controls are not gated by environment flags.
2. Keep configuration that selects an implementation: `STRIPE_API_HOST` / `STRIPE_API_PORT` optionally route the real Stripe SDK to the local `vercel-labs/emulate` server instead of `api.stripe.com`, and `REALTIME_BROKER` chooses the in-memory or PostgreSQL broker.
3. Keep `FEATURE_JOBS_ENABLED` because it selects whether the app uses PostgreSQL-backed `pg-boss` or the inline job queue. This changes infrastructure behavior, not whether a product route is available.
4. Remove the API and Vite feature-enabled environment variables, container options, UI checks, and CLI options for the always-on modules. Keep authorization checks, such as requiring the platform admin role.

## Consequences

- The web app no longer has `VITE_FEATURE_*` switches that hide or disable supported product features.
- The API always registers store, billing, admin, and realtime routes when its required database and auth dependencies are present.
- Store operations always resolve the requested store slug and enforce membership. The single-default-store fallback is removed.
- Billing always creates a checkout session through the configured payment gateway and applies the free-plan book limit.
- ADR-0004 remains in effect for the realtime broker choice and for background jobs. This decision supersedes its realtime feature toggle.
