# API Docs, Storybook, and bp CLI

This feature verifies the developer- and agent-facing surfaces: Scalar OpenAPI 3.1 docs, Storybook component catalog, and the unified `@starter/cli` (`pnpm bp`) commands.

## Sub-features

- `api-docs` serves OpenAPI 3.1 JSON at `/openapi.json` and Scalar interactive UI at `/docs`.
- `bp-cli-json` outputs valid machine-readable JSON from `pnpm bp doctor --json` and `pnpm bp routes --json`.
- `bp-cli-unknown` exits with code `1` on unknown subcommands.
- `storybook-catalog` builds and serves `@starter/ui` (web + email) and `apps/web` stories.

## How to get to it (user POV)

- Click `API Docs` in the web header or open `${API_URL}/docs`.
- Run `pnpm bp <command>` in a terminal.
- Run `pnpm run storybook` and open `$(pnpm --silent run portless-cli get storybook)`.

## Driving it with curl and pnpm bp

Preconditions:

- `control-bp.sh doctor` exits `0`.

- **OpenAPI & Scalar docs.** Run `curl -sf "${API_URL}/openapi.json" | grep -q '"openapi":"3.1.0"'` (or formatted) and `curl -sf "${API_URL}/docs" | grep -q 'API Reference'`. Both exit `0`.
- **CLI doctor & routes.** Run `pnpm bp doctor --json > "${ARTIFACT_DIR}/bp-doctor.json"` and `pnpm bp routes --json > "${ARTIFACT_DIR}/bp-routes.json"`. Both exit `0` and parse as valid JSON with `"ok": true` and `routes.length > 10`.
- **CLI unknown command.** Run `pnpm bp nonexistent-command`; confirm non-zero exit code (`1`).
- **Storybook build.** Run `pnpm run storybook:build`; confirm exit code `0` and `apps/storybook/dist/index.html` exists.
- **Proof.** Retain `bp-doctor.json` and `bp-routes.json` in `${ARTIFACT_DIR}`.

## Gotchas

- `pnpm bp sync:versions --check` fails whenever `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, or `Dockerfile` drifts from `mise.toml`. Run `pnpm bp sync:versions` to resync.
