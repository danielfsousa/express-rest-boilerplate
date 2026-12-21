# `typescript-blueprint` verification map

This directory is the maintained source for verifying the user-facing behavior of `typescript-blueprint`. Read this index before driving the stack, then follow the matching feature recipe.

## Baseline preconditions

- Export a unique `RUN_ID` and `ARTIFACT_DIR="/tmp/bp-verify-artifacts-${RUN_ID}"`.
- Launch the live stack via `.agents/skills/verify-typescript-blueprint/scripts/control-bp.sh launch`.
- Seed data provides the `default` store (`Default Bookstore`) with 4 published books (`BP-TS-001` through `BP-QA-004`).
- Run `.agents/skills/verify-typescript-blueprint/scripts/control-bp.sh doctor` and confirm exit code `0`.
- Never drive an instance that was not launched by this verification run.

## Driving conventions

- Start every recipe from the verified baseline state unless its preconditions state otherwise.
- Prefer accessible roles and labels (`agent-browser find role`, `find label`, `snapshot -i` refs) over CSS selectors.
- Always resolve URLs dynamically via `pnpm --silent run portless-cli get <web|api|storybook>` (never hardcode ports).
- Run browser actions under `--session "bp-${RUN_ID}"`.
- Never delete `${ARTIFACT_DIR}` during cleanup.

## Proof and skip reporting

- Capture both the user action and the resulting persisted state (not only an optimistic banner).
- UI proof includes an ARIA snapshot (`*.aria.txt`), a screenshot (`*.png`), and empty `agent-browser errors`.
- Mutation proof includes a page reload or second view confirming DB persistence.
- Worker proof includes both the UI state transition and the worker log confirmation.
- CLI proof includes the exact command, stdout, and exit code.

## Feature entry contract

Each feature file starts with an H1 title and one summary paragraph, followed by exactly four H2 sections in order:
1. `Sub-features`
2. `How to get to it (user POV)`
3. `Driving it with agent-browser` (or the relevant harness)
4. `Gotchas`

## Features

- [Storefront browsing, search, and theme persistence](./storefront-browsing.md) covers `/s/default`, search filtering, empty search recovery, locale switching, and light/dark theme persistence.
- [Authentication and store management](./auth-and-stores.md) covers `/auth/sign-up`, same-origin session persistence, creating a store, and signing out.
- [Merchant catalog and customer checkout](./merchant-catalog-and-checkout.md) covers adding a book, storefront checkout, atomic stock reservation, and merchant order tracking.
- [Worker CSV exports and S3 storage](./worker-csv-exports.md) covers queueing a CSV export, `pg-boss` background processing, Floci S3 upload, and CSV download.
- [API Docs, Storybook, and bp CLI](./api-docs-storybook-and-cli.md) covers Scalar `/docs`, `/openapi.json`, Storybook UI catalog, and `pnpm bp` agent commands.
