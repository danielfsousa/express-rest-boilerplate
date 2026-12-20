# CLAUDE.md

Read [AGENTS.md](./AGENTS.md) first — it is the single source of truth for workspace architecture, toolchain commands, and coding guardrails in `typescript-blueprint`.

## Quick Reference

- **Toolchain:** Node.js 26 + pnpm 12 (`mise.toml`), unified under Vite+ (`vp`).
- **Checks:** `pnpm run check`, `pnpm run lint`, `pnpm run typecheck`, `pnpm run lint:ls`, `pnpm run env:scan`.
- **Tests:** `pnpm run test` (unit + integration), `pnpm run test:cov` (coverage), `pnpm run test:e2e` (Playwright).
- **Build:** `pnpm run build`, `pnpm run storybook:build`.
- **API SDK codegen:** `pnpm --filter @starter/api openapi:export && pnpm --filter @starter/web api:generate`.
- **Conventions:** Newspaper ordering (exports at top, helpers below), `max-params: 3`, strict Oxlint rules, kebab-case filenames (`ls-lint`), low-mock testing, Varlock `.env.schema` (never read `.env` directly).
