---
name: verify-typescript-blueprint
description: "Launch, health-check, drive end-to-end, capture proof artifacts, and cleanly tear down the live typescript-blueprint stack (API, Web, Worker, PostgreSQL 17, Floci S3, Storybook, and bp CLI) using agent-browser and curl. Use whenever proving UI, API, worker, or CLI changes against the real running apps."
---

# Verify `typescript-blueprint`

This skill drives the real `typescript-blueprint` full-stack apps (`apps/api`, `apps/web`, `apps/worker`, `apps/storybook`, and `@starter/cli`) the way a user does, captures durable proof artifacts, and cleans up only what the run started.

Read [`features/README.md`](./features/README.md) first to pick the exact feature recipe(s) for the change you are verifying.

## Launch

Every verification run uses a unique `RUN_ID` and isolated scratch directory (`/tmp/bp-verify-${RUN_ID}`) for PIDs and logs, while keeping proof artifacts in `/tmp/bp-verify-artifacts-${RUN_ID}` so cleanup never deletes evidence.

```bash
export RUN_ID="verify-$(date +%s)"
export ARTIFACT_DIR="/tmp/bp-verify-artifacts-${RUN_ID}"
.agents/skills/verify-typescript-blueprint/scripts/control-bp.sh launch
```

What `launch` does (from an empty database state):
1. Ensures the Portless local proxy is running (`pnpm run portless:ci` if not already up).
2. Boots PostgreSQL 17 and Floci S3 via `pnpm run infra:up` and waits until Postgres reports healthy.
3. Runs Drizzle migrations (`db:migrate`) and idempotent demo seeding (`db:seed`, creating the `default` store with 4 sample books).
4. Starts `apps/api` (`dev:api`), `apps/web` (`dev:web`), and `apps/worker` (`dev:worker`) in the background, recording their exact PIDs in `/tmp/bp-verify-${RUN_ID}/pids.env`.
5. Waits until `GET <API_URL>/health/ready` returns `{"status":"ok","checks":{"database":"ok"}}`, `GET <WEB_URL>/s/default` returns HTTP `200`, and the worker log prints `Worker started and listening for pg-boss jobs`.

> **Isolation note:** Multiple git worktrees run side by side without port conflicts because Portless prefixes domains with the worktree branch (`<branch>.web.localhost`, `<branch>.api.localhost`) and Docker Compose publishes Postgres/Floci on dynamic host ports. Within a single worktree, do not run two concurrent `launch` sessions against the same Portless domain.

## Doctor

Run this read-only check before driving any feature (and whenever anything looks unexpected):

```bash
.agents/skills/verify-typescript-blueprint/scripts/control-bp.sh doctor
```

Doctor verifies:
- Tracked API, Web, and Worker PIDs from this `RUN_ID` are alive.
- `GET <API_URL>/health/ready` returns `200` with `database: "ok"`.
- `GET <WEB_URL>/api/v1/stores/default/books` returns `200` through Vite's same-origin proxy with seeded books present.
- `pnpm bp doctor --json` reports `"ok": true`.

If Doctor exits non-zero, stop and fix the instance before driving features.

## Drive

Use `agent-browser` with a run-scoped session (`--session "bp-${RUN_ID}"`) for web flows, `curl` for HTTP API probes, and `pnpm bp` for CLI flows.

Resolve the current worktree's dynamic URLs once:

```bash
export WEB_URL="$(pnpm --silent run portless-cli get web)"
export API_URL="$(pnpm --silent run portless-cli get api)"
```

Always prefer accessible locators (`find role`, `find label`, `snapshot -i` refs) over CSS classes or coordinates:

```bash
agent-browser --session "bp-${RUN_ID}" open "${WEB_URL}/s/default"
agent-browser --session "bp-${RUN_ID}" wait --load networkidle
agent-browser --session "bp-${RUN_ID}" snapshot -i
```

See the exact step-by-step recipes in [`features/README.md`](./features/README.md):
- [`features/storefront-browsing.md`](./features/storefront-browsing.md)
- [`features/auth-and-stores.md`](./features/auth-and-stores.md)
- [`features/merchant-catalog-and-checkout.md`](./features/merchant-catalog-and-checkout.md)
- [`features/worker-csv-exports.md`](./features/worker-csv-exports.md)
- [`features/api-docs-storybook-and-cli.md`](./features/api-docs-storybook-and-cli.md)

## Evidence

Write all proof artifacts into `${ARTIFACT_DIR}` (default `/tmp/bp-verify-artifacts-${RUN_ID}`):
- **UI proof:** capture both an accessibility snapshot (`agent-browser snapshot -i > "${ARTIFACT_DIR}/<feature>.aria.txt"`) and a PNG screenshot (`agent-browser screenshot "${ARTIFACT_DIR}/<feature>.png"`), plus `agent-browser errors` (must be empty).
- **Mutation proof:** exercise the real user form or button, then confirm persistence from a second view or after `agent-browser reload` (never trust a toast or optimistic state alone).
- **Async worker proof:** confirm both the UI state change (e.g., `Download CSV` link appears and downloads valid CSV bytes) and the worker log entry in `/tmp/bp-verify-${RUN_ID}/worker.log`.
- **CLI proof:** save stdout, stderr, and exit code for `pnpm bp` commands.

Proof artifacts live outside `/tmp/bp-verify-${RUN_ID}` and **must survive `cleanup`**.

## Cleanup

Tear down only the browser session and processes started by this `RUN_ID` (never `pkill` by process name):

```bash
.agents/skills/verify-typescript-blueprint/scripts/control-bp.sh cleanup
```

Cleanup:
1. Closes `agent-browser --session "bp-${RUN_ID}"`.
2. Sends `SIGTERM` to the exact process groups recorded in `/tmp/bp-verify-${RUN_ID}/pids.env`.
3. Removes `/tmp/bp-verify-${RUN_ID}` scratch logs and PIDs while leaving `${ARTIFACT_DIR}` untouched.
4. Leaves Docker Compose containers running for fast subsequent runs unless `--down-infra` is passed (`control-bp.sh cleanup --down-infra`).

## Helpers

- [`scripts/control-bp.sh`](./scripts/control-bp.sh): executable lifecycle controller:
  - `control-bp.sh launch`: boot infra, migrate, seed, start API, Web, and Worker, then wait until usable.
  - `control-bp.sh doctor`: read-only readiness check of PIDs, DB health, seeded proxy API, and `bp doctor`.
  - `control-bp.sh cleanup [--down-infra]`: stop only this run's browser session and server PIDs; preserve `${ARTIFACT_DIR}`.
