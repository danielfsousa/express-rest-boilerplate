---
name: bp-cli
description: Use the unified `@starter/cli` (`pnpm bp`) developer and agent CLI for inspecting API routes, checking workspace/toolchain health, scaffolding vertical-slice API features, syncing `mise.toml` versions, running worktree-scoped local services, and starting local emulators. Trigger whenever inspecting routes, checking local environment health, scaffolding a feature, syncing Node/Bun/pnpm versions, or running commands against dynamic local Docker/Portless endpoints.
---

# `bp` — Unified Monorepo CLI (`packages/cli`)

`packages/cli` (`@starter/cli`) consolidates the monorepo's developer and agent workflows behind a single `cac`-powered CLI invoked via `pnpm bp <command>`.

## Commands

| Command | Purpose | Agent-friendly output |
| --- | --- | --- |
| `pnpm bp routes` | List all documented OpenAPI operations from `packages/contracts/openapi.json` | `pnpm bp routes --json` |
| `pnpm bp doctor` | Verify Node, pnpm, Bun, Varlock schema, `ls-lint`, and `mise.toml` version sync | `pnpm bp doctor --json` |
| `pnpm bp make:feature <name>` | Scaffold `apps/api/src/features/<name>/{routes,service,handlers}.ts` (kebab-case) | Prints exact next steps (`apps/api/src/routes.ts` + `pnpm run api:sync`) |
| `pnpm bp sync:versions` | Derive Node/Bun/pnpm version pins from `mise.toml` across the monorepo | `pnpm bp sync:versions --check --json` |
| `pnpm bp setup` | Bootstrap deps, Varlock codegen, local infra, DB migrate, and seed | Exit code `0` on success |
| `pnpm bp env:exec -- <cmd...>` | Resolve dynamic Docker Compose & Portless URLs for the current worktree and run `<cmd>` | Preserves child exit code |
| `pnpm bp emulators` | Start local Bird email + Stripe emulators and sync email templates | Structured Pino JSON logs |
| `pnpm bp create [name]` | Scaffold a new repository from `typescript-blueprint` | Same flags as `create-typescript-blueprint` |

## Agent Best Practices (AX)

1. **Prefer `--json` when inspecting state:** Use `pnpm bp routes --json`, `pnpm bp doctor --json`, and `pnpm bp sync:versions --check --json` instead of parsing human-formatted tables.
2. **Never hardcode local ports:** When running DB migrations, seeds, or local dev servers in a worktree, wrap them with `pnpm bp env:exec -- <cmd>` (or `pnpm run with:local-services -- <cmd>`).
3. **Adding a new API feature:**
   - Run `pnpm bp make:feature <kebab-name>`
   - Register the router and OpenAPI routes in `apps/api/src/routes.ts`
   - Run `pnpm run api:sync` to regenerate `packages/contracts/openapi.json`, `@starter/apikit` (TanStack Query + TS models + MSW), and `@starter/contracts/generated` (Zod v4).
4. **Updating Node, Bun, or pnpm versions:** Edit `mise.toml` only, then run `pnpm bp sync:versions`.
