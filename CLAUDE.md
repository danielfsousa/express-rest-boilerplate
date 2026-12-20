# CLAUDE.md

Read [AGENTS.md](./AGENTS.md) first — it is the single source of truth for workspace architecture, toolchain commands, and coding guardrails in `typescript-blueprint`.

## Quick Reference

- **Toolchain:** Node.js 26 + pnpm 12 (`mise.toml`), unified under Vite+ (`vp`).
- **Checks:** `pnpm run check`, `pnpm run lint`, `pnpm run typecheck`, `pnpm run lint:ls`, `pnpm run env:scan`.
- **Tests (follow `/writing-tests` skill):** `pnpm run test:fast` (fast agent loop: unit + Tear PBT + Tear MBT + EveryState TLA+), `pnpm run test:unit`, `pnpm run test:integration`, `pnpm run test:mbt`, `pnpm run test:formal`, `pnpm run test:e2e` (parallel MSW Playwright journeys), `pnpm run test:load:smoke` (k6), `pnpm run test:cov`.
- **Guardrails:** Never silently modify passing `e2e/` tests or `specs/*.tla` formal specs (`CODEOWNERS` requires human review). Reference `node_modules/@anomaly/tear/skills/tear/SKILL.md` for Tear PBT/MBT and `node_modules/everystate/skills/formal-verification/SKILL.md` for EveryState.
- **Build:** `pnpm run build`, `pnpm run storybook:build`.
- **API SDK codegen:** `pnpm --filter @starter/api openapi:export && pnpm --filter @starter/web api:generate`.
- **Conventions:** Newspaper ordering (exports at top, helpers below), `max-params: 3`, strict Oxlint rules, kebab-case filenames (`ls-lint`), low-mock testing, Varlock `.env.schema` (never read `.env` directly).
