---
name: formal-verify-typescript-blueprint
description: "Run and maintain formal verification checks for typescript-blueprint: EveryState TLA+ model checking of order checkout/settlement/cancellation concurrency (specs/OrderSettlement.tla), @anomaly/tear model-based concurrency tests for rate limiting and realtime channel isolation, and @anomaly/tear property-based tests for order domain invariants. Use whenever editing orders.service.ts, orders.domain.ts, repositories/orders.ts, repositories/books.ts, middleware/rate-limit.ts, or packages/runtime/src/realtime.ts."
---

# Formal verification for `typescript-blueprint`

Use this skill whenever a change touches order checkout, Stripe webhook settlement, order status transitions, stock reservation/restoration, API rate limiting, or realtime pub/sub channel routing.

## Coverage record

- **Sync commit:** `493d408`
- **Tool versions:** `everystate 0.4.13` (TLA+ model checker), `@anomaly/tear 0.4.0` (MBT + PBT).

Move the sync commit forward only after confirming that every check below still accurately describes the code at the new commit (every indivisible step in the model matches one indivisible step in the code, and no new write path bypasses the guarded state).

### 1. Order settlement & inventory conservation (TLA+ via EveryState)

- **Spec & config:** `specs/OrderSettlement.tla`, `specs/OrderSettlement.cfg`
- **Command:** `pnpm run test:formal` (`everystate specs/OrderSettlement.tla`)
- **Covered code:**
  - `apps/api/src/features/orders/orders.domain.ts` — `transitionOrderState`, `ORDER_TRANSITIONS`, `canTransitionOrderStatus`, `shouldRestoreStockOnTransition`
  - `apps/api/src/features/orders/orders.service.ts` — `createOrderForStore` (`reserveStockAndInsertOrder`), `settlePaidOrder`, `updateOrderStatusForStore`
  - `packages/db/src/repositories/books.ts` — `BooksRepository.decrementPublishedStock`, `BooksRepository.incrementStock`
  - `packages/db/src/repositories/orders.ts` — `OrdersRepository.findWithCustomerById`, `OrdersRepository.updateStatus`
- **Properties:**
  - `NoOversell`: available book stock never drops below zero across concurrent checkouts.
  - `IdempotentSettlement`: each order settles at most once (`paidCount[o] <= 1`), even when Stripe webhooks arrive concurrently or retry.
  - `StockConservation`: available stock plus units held by non-cancelled orders (`pending_payment`, `paid`, `fulfilled`, `refunded`) always equals `InitialStock`.
- **Bounds & assumptions:** `InitialStock = 2`, `Orders = {"o1", "o2"}`, `Workers = {"w1", "w2"}`, single-unit orders, single book SKU, PostgreSQL default `READ COMMITTED` isolation. `CreateOrder` models `decrementPublishedStock` as one atomic SQL conditional `UPDATE`. `settlePaidOrder` and `updateOrderStatusForStore` are modeled as two-step read-then-write (`Begin*` -> `Commit*`) because `findWithCustomerById` does not lock with `FOR UPDATE` and `updateStatus` does not guard `WHERE status = previousStatus` (`CompareAndSwap = FALSE` at commit `493d408`).
- **Known open finding at commit `493d408`:** `CompareAndSwap = FALSE` reflects the current code and **fails** both `IdempotentSettlement` (6 steps: two concurrent `settlePaidOrder` webhooks read `pending_payment` and both commit `paid`) and `StockConservation` (6 steps: concurrent `settlePaidOrder` and `updateOrderStatusForStore('cancelled')` restore stock and still overwrite status to `paid`). When the product code is fixed to guard `OrdersRepository.updateStatus` with `WHERE status = previousStatus` (or lock the order row with `SELECT ... FOR UPDATE`), flip `CompareAndSwap = TRUE` in `specs/OrderSettlement.cfg` and re-verify (all 4 invariants pass across 1,833 distinct states).
- **Reading results:** Read every EveryState / TLA+ result with the `/statechart` skill so invariant violations are shown as shortest paths in plain words and passing models are rendered as state charts.
- **Not covered:** Multi-item orders across multiple books, Stripe Checkout session creation failures after DB commit, `pg-boss` job delivery retries, and database crashes.

### 2. Rate-limiter isolation under concurrent requests (`@anomaly/tear` MBT)

- **Harness:** `apps/api/test/tear/rate-limit.tear.ts`
- **Command:** `pnpm exec tear test apps/api/test/tear/rate-limit.tear.ts --runs 100` (also part of `pnpm run test:mbt`)
- **Covered code:** `apps/api/src/middleware/rate-limit.ts` (`createRateLimitMiddleware`)
- **Properties:** Per-IP allowed requests never exceed `maxRequests` (`3`) within a window under `concurrency: 2`; rejected requests return `429` with `X-RateLimit-Remaining: 0` and `Retry-After` present; traffic from `10.0.0.1` never affects `10.0.0.2`.
- **Bounds & assumptions:** `maxSteps = 12`, `concurrency = 2`, `windowMs = 60_000`, `maxRequests = 3`, two client IPs, fixed in-memory clock (window expiration and `> 10_000` bucket pruning are not exercised).

### 3. Realtime broker channel isolation (`@anomaly/tear` MBT)

- **Harness:** `packages/runtime/test/tear/realtime-broker.tear.ts`
- **Command:** `pnpm exec tear test packages/runtime/test/tear/realtime-broker.tear.ts --runs 100` (also part of `pnpm run test:mbt`)
- **Covered code:** `packages/runtime/src/realtime.ts` (`createMemoryRealtimeBroker`, `createChannelRegistry`)
- **Properties:** Across interleaved concurrent `subscribe`, `unsubscribe`, and `publish` calls (`concurrency: 2`), `store:a` subscribers never receive `store:b` messages and vice versa; active subscriber counts never go negative.
- **Bounds & assumptions:** `maxSteps = 14`, `concurrency = 2`, two channels (`store:a`, `store:b`), in-memory broker only (`createPostgresRealtimeBroker` LISTEN/NOTIFY transport is covered by Testcontainers integration tests, not this model).

### 4. Order domain algebra & transition matrix (`@anomaly/tear` PBT)

- **Harness:** `apps/api/src/features/orders/orders.domain.test.ts`
- **Command:** `pnpm exec vp test run apps/api/src/features/orders/orders.domain.test.ts` (also part of `pnpm run test:unit`)
- **Covered code:** `apps/api/src/features/orders/orders.domain.ts` (`calculateOrderTotalCents`, `canTransitionOrderStatus`, `shouldRestoreStockOnTransition`)
- **Properties:** `calculateOrderTotalCents` is non-negative, additive across concatenated item lists, and scales linearly with quantity; `canTransitionOrderStatus` forbids self-loops, regression to `pending_payment`, and exits from terminal states (`cancelled`, `refunded`); `shouldRestoreStockOnTransition` is true only on valid transitions to `cancelled`.

## Workflow for an agent mid-change

1. **Check whether your diff touches covered code:**
   ```sh
   git diff 493d408 -- \
     apps/api/src/features/orders/orders.domain.ts \
     apps/api/src/features/orders/orders.service.ts \
     packages/db/src/repositories/books.ts \
     packages/db/src/repositories/orders.ts \
     apps/api/src/middleware/rate-limit.ts \
     packages/runtime/src/realtime.ts
   ```
2. **Run all checks:**
   ```sh
   pnpm run test:formal
   pnpm run test:mbt
   pnpm exec vp test run apps/api/src/features/orders/orders.domain.test.ts
   ```
3. **Distinguish a real bug from model drift:**
   - **TLA+ failure:** Replay every step of the counterexample against the real code (`orders.service.ts` + `repositories/*.ts`) and read the trace with `/statechart`. If every step can happen in the real code, it is a real bug — report it and do not weaken the invariant. If a step cannot happen because the code changed (for example, `updateStatus` now checks `WHERE status = previousStatus`), update `specs/OrderSettlement.tla` / `specs/OrderSettlement.cfg` to match the code first, then rerun.
   - **Tear MBT / PBT failure:** Replay the printed `tpbt1_...` or `tpbt2_...` token to confirm determinism. Since Tear drives the real TypeScript code, a failure is either a real bug in product code or an outdated assertion in the harness after an intentional contract change.
4. **Update the sync commit:** After confirming all checks accurately describe the code at `HEAD` (and proving any updated check can still fail on a scratch break), update `Sync commit` above. For periodic drift audits across many commits, use `/maintain-formal-verification-skill`.
