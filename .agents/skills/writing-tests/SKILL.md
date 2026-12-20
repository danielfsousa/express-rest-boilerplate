---
name: writing-tests
description: Write, refactor, and run tests in typescript-blueprint across Vitest (unit/component + MSW + Tear PBT), Testcontainers integration, Playwright E2E journeys + MSW, Tear MBT (*.tear.ts), and EveryState (TLA+). Use whenever adding, fixing, or hardening tests.
---

# Writing Tests in `typescript-blueprint`

Follow this layer decision matrix and repository contract whenever adding or updating tests.

## 1. Layer Decision Matrix

| What you are verifying | Layer | Runner / Command |
| --- | --- | --- |
| Pure functions, Zod parsers, hooks, UI empty/loading/4xx/5xx matrices | **Vitest Unit & Component (+ MSW)** | `pnpm run test:unit` |
| Mathematical / domain invariants across all inputs (pricing, transitions, parsing, locales) | **Tear PBT (`@anomaly/tear/pbt/vitest`)** | `pnpm run test:unit` |
| Real PostgreSQL RLS, Drizzle migrations, S3 (Floci), Stripe `emulate`, Bird email, WebSockets | **Testcontainers Integration** | `pnpm run test:integration` |
| Stateful/concurrent races, retries, check-then-act, pub/sub ordering | **Tear MBT (`*.tear.ts`)** | `pnpm run test:mbt` |
| Multi-actor state-machine protocols (checkout, webhook idempotency, locking) | **EveryState (TLA+)** | `pnpm run test:formal` |
| Golden-path user journeys & cross-page browser failures (`401`, `404`, `409`, `500`, reload persistence) | **Playwright E2E + Shared MSW** | `pnpm run test:e2e` |
| Unmocked live stack contract smoke check | **Playwright `@smoke`** | `pnpm run test:e2e:smoke` |
| API latency, throughput, and SLO regression checks | **Grafana k6 (`load-tests/*.k6.js`)** | `pnpm run test:load:smoke` / `pnpm run test:load` |

## 2. Single-Line Commands

- **Fast agent-turn loop (no Docker, ~5s):** `pnpm run test:fast` (`test:unit` + `test:mbt` + `test:formal`)
- **Full coverage suite (requires Docker/OrbStack):** `pnpm run test:cov`
- **Parallel MSW Playwright journeys (hermetic):** `pnpm run test:e2e`
- **Live unmocked smoke test:** `pnpm run test:e2e:smoke`

## 3. Repository Conventions

- **Shared MSW stateful handler factories:** Always build per-test handlers via `createAppMockHandlers()` in [apps/web/src/test/msw-handlers.ts](../../../apps/web/src/test/msw-handlers.ts). Keep all mock state inside the factory closure — never use module-level mutable state.
- **Per-test Playwright overrides:** Use `network.use(http.post(...))` from [e2e/fixtures.ts](../../../e2e/fixtures.ts) for error states (`401`, `409`, `500`).
- **Accessible selectors & zero sleeps:** Prefer `getByRole`, `getByLabel`, `getByText`. Never use `page.waitForTimeout(...)`. Wait for SSR hydration with `page.goto(url, { waitUntil: 'networkidle' })` before submitting SSR forms.
- **Low-mock backend tests:** Use real seams (`startTestPostgres`, `createMemoryStorage`, `createMemoryPaymentGateway`, `createConsoleMailer`, `createBirdEmulator`, `createInlineJobQueue`) over `vi.mock`.
- **Naming (`ls-lint`):** Use kebab-case filenames: `*.test.ts`, `*.test.tsx`, `*.pbt.test.ts`, `*.integration.test.ts`, `*.tear.ts`, `*.spec.ts`.

## 4. Red-Green & Anti-Cheat Rules

1. **Never weaken passing E2E tests or formal specs** to make a build green. When a test fails, determine whether the app or test is wrong first. PRs touching `e2e/` or `specs/` require explicit human review (`CODEOWNERS`).
2. **Prove new tests can fail:** For bug fixes, write a failing reproduction test before fixing the code. For Tear PBT/MBT and EveryState specs, plant a bug (or maintain a `*Broken.cfg`), observe the counterexample/violation, then revert.
3. **Name every Tear assertion:** `expect(x, 'invariant-name')` and `assert(cond, 'invariant-name', detail)` so shrinking and replay tokens stay stable.

## 5. Tear & EveryState Quick Reference

- Read Tear's bundled skill at `node_modules/@anomaly/tear/skills/tear/SKILL.md` and EveryState's skill at `node_modules/everystate/skills/formal-verification/SKILL.md`.
- **Tear replay tokens:** Property failures print `PBT_REPLAY=tpbt2_…`; model failures print `tear test <file> --replay tpbt1_…`.
- **Tear exit codes:** `0` pass, `1` counterexample found, `2` bounded/inconclusive, `3` usage/infra error.
- **EveryState exit codes:** `0` verified, `11` deadlock, `12` invariant violated, `13` liveness violated.

## 6. Real Exemplars in This Repo

- **Vitest + MSW Component:** [apps/web/src/features/stores/components/stores-components.test.tsx](../../../apps/web/src/features/stores/components/stores-components.test.tsx)
- **Shared MSW Factory:** [apps/web/src/test/msw-handlers.ts](../../../apps/web/src/test/msw-handlers.ts)
- **Playwright E2E + MSW Journey:** [e2e/journeys/merchant-catalog.spec.ts](../../../e2e/journeys/merchant-catalog.spec.ts)
- **Playwright Live Smoke:** [e2e/smoke.spec.ts](../../../e2e/smoke.spec.ts)
- **Testcontainers Integration:** [apps/api/test/integration/orders.integration.test.ts](../../../apps/api/test/integration/orders.integration.test.ts)
- **Tear PBT (Vitest):** [apps/api/src/features/orders/orders.pbt.test.ts](../../../apps/api/src/features/orders/orders.pbt.test.ts)
- **Tear MBT (Concurrent Simulation):** [apps/api/test/tear/rate-limit.tear.ts](../../../apps/api/test/tear/rate-limit.tear.ts)
- **EveryState Formal Spec (TLA+):** [specs/OrderSettlement.tla](../../../specs/OrderSettlement.tla)
