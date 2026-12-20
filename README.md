# typescript-blueprint

A production-ready, full-stack TypeScript monorepo starter built with **Hono 5**, **TanStack Start**, **Drizzle ORM** (PostgreSQL 17 Row-Level Security), **Better Auth**, **Tailwind CSS v4 + Base UI**, **Storybook 10**, and **Vite+**.

## Highlights

- **Type-Safe API & Auto-Generated SDK:** Hono 5 + `@hono/zod-openapi` exports an OpenAPI 3.1 spec (`packages/contracts/openapi.json`), serves interactive **Scalar** API docs at `/docs`, and generates the `@starter/api-client` package (typed TanStack Query hooks, models, MSW handlers) and `@starter/contracts/generated` Zod schemas via **Orval** (`pnpm run api:sync`).
- **Modern Web Stack:** TanStack Start (SSR + file-based routing), React 19, TanStack Query, TanStack Form, TanStack Store, and Paraglide i18n (`en`, `pt-BR`).
- **Starter Stone Design System:** Tailwind CSS v4 + `@base-ui/react` primitives in `@starter/ui`, documented in [DESIGN.md](./DESIGN.md), browsable in Storybook 10 (`pnpm run storybook`), and shared as zero-dependency tokens with React Email templates (`@starter/email`).
- **Multi-Tenant PostgreSQL with RLS:** Drizzle ORM 1.0 + UUIDv7 keys + Row-Level Security enforced on `app_user` (`NOSUPERUSER NOBYPASSRLS`) via `withStoreContext` / `withStoreTransaction`.
- **Complete Auth & Security Baseline:** Better Auth (email/password, reset password, email verification, optional GitHub/Google OAuth, organizations, RBAC, admin impersonation), global error handling, `secureHeaders`, `bodyLimit`, sliding-window rate limiting, and optional Cloudflare Turnstile verification.
- **Zero-Config Local Emulation:** Local PostgreSQL 17 + Floci S3 (`compose.yml`), Console/Resend/Bird email adapters (`EMAIL_PROVIDER=console` default), fake/emulated payment backend (`PAYMENT_MODE=fake` default or `vercel-labs/emulate`), and friendly HTTPS local domains via **Portless**.
- **Unified Fast Tooling:** Node.js 26 + pnpm 12 (`mise.toml`), Vite+ (`vp fmt`, `vp lint`, `vp check`, `vp test`), Oxlint (`@cloudflare/oxlint-config` with package-scoped plugins), `ls-lint` kebab-case filename enforcement, **Varlock** typed `.env.schema` + secret scanning, and **Lefthook** parallel pre-commit hooks.

## Workspace Layout

```text
apps/
  api/        Hono 5 REST + OpenAPI 3.1 + Scalar /docs + WebSockets + Better Auth
  web/        TanStack Start + React 19 + Orval TanStack Query SDK + Starter Stone UI
  storybook/  Shared Storybook for UI kit, email primitives, and web app components
  worker/     pg-boss background job worker (emails, CSV exports)
packages/
  cli/        create-typescript-blueprint project scaffolding CLI
  contracts/  Shared Zod schemas and domain types
  db/         Drizzle ORM 1.0 schema, migrations, RLS helpers, repositories, Testcontainers harness
  email/      React Email templates + Console, Resend, Bird, and Noop mailers
  i18n/       Paraglide i18n messages (en, pt-BR)
  jobs/       pg-boss and inline job queue adapters
  runtime/    Runtime isolation adapters (Node.js, Bun, Cloudflare R2/KV/Turnstile, S3, Pino, OTel)
  ui/         Starter Stone UI kit (Tailwind CSS v4 + Base UI + web and email primitives)
infra/
  terraform/  Cloudflare + Neon + Render infrastructure-as-code
docs/
  adr/        Architecture Decision Records (ADR-0001 through ADR-0007)
  guides/     Developer guides (style guide, adding a feature, architecture, deployment)
```

## Quickstart

### Prerequisites

- **Node.js 26** and **pnpm 12** (run `mise install` to install exact versions from `mise.toml`)
- **Docker** or **OrbStack** (for local PostgreSQL 17, Floci S3, and Testcontainers integration tests)

### 1. Bootstrap Everything

```bash
pnpm run setup
```

This installs dependencies, validates Varlock `.env.schema` files and generates typed `env.d.ts`, starts local PostgreSQL and Floci S3 containers, and runs migrations and seeds.

### 2. Start Local Development

```bash
pnpm run dev:all
```

Or run services individually:

| Service         | Command                  | Local URL                                                    |
| --------------- | ------------------------ | ------------------------------------------------------------ |
| Web App         | `pnpm run dev:web`       | `pnpm --silent run portless-cli get web`                     |
| API Server      | `pnpm run dev:api`       | `pnpm --silent run portless-cli get api`                     |
| API Docs        | (served by API)          | Add `/docs` to the API URL                                   |
| OpenAPI 3.1     | (served by API)          | Add `/openapi.json` to the API URL                           |
| Worker          | `pnpm run dev:worker`    | Background `pg-boss` consumer                                |
| Storybook       | `pnpm run storybook`     | `pnpm --silent run portless-cli get storybook`               |
| Local Emulators | `pnpm run dev:emulators` | URLs are printed when their OS-assigned listener ports start |

## Key Commands

| Command                    | Purpose                                                               |
| -------------------------- | --------------------------------------------------------------------- |
| `pnpm run setup`           | First-time workspace bootstrap (deps, env codegen, infra, migrations) |
| `pnpm run dev:all`         | Start Docker Compose infra + API + Web + Worker via Portless          |
| `pnpm run api:sync`        | Export `openapi.json` and regenerate Orval TanStack Query SDK         |
| `pnpm run check`           | Format + type-aware Oxlint + TypeScript check (cached via Vite Task)  |
| `pnpm run check:fix`       | Auto-format and check the entire monorepo                             |
| `pnpm run lint:ls`         | Enforce kebab-case filename and directory conventions (`ls-lint`)     |
| `pnpm run env:scan`        | Scan repository for leaked secrets via Varlock                        |
| `pnpm run test`            | Run unit, component, and Testcontainers integration tests             |
| `pnpm run test:cov`        | Run full test suite with V8 coverage thresholds                       |
| `pnpm run build`           | Build all workspace packages and `apps/web`                           |
| `pnpm run storybook:build` | Build static Storybook for UI kit, email, and web app components      |

## Configuration & Environment Schemas

Environment configuration is managed by **Varlock** using typed `.env.schema` files (zero `.env.example` drift):

- Root [`.env.schema`](./.env.schema): shared database, S3, email (`EMAIL_PROVIDER=console|resend|bird|noop`), telemetry, and background-job settings.
- [`apps/api/.env.schema`](./apps/api/.env.schema): API port, Better Auth secret, payment mode (`PAYMENT_MODE=fake|emulate`), optional OAuth, optional Turnstile, and Scalar docs toggle.
- [`apps/web/.env.schema`](./apps/web/.env.schema): browser-safe `VITE_*` variables only.
- [`apps/worker/.env.schema`](./apps/worker/.env.schema) & [`packages/email/.env.schema`](./packages/email/.env.schema): scoped imports from root.

Validate configuration safely without printing secrets:

```bash
pnpm exec varlock load --agent
```

## Documentation

- [DESIGN.md](./DESIGN.md) — Starter Stone design system, tokens, and component guidelines
- [apps/storybook](./apps/storybook) — Shared component catalog for `@starter/ui` and `apps/web` components, with an upstream Base UI documentation link
- [AGENTS.md](./AGENTS.md) & [CLAUDE.md](./CLAUDE.md) — Architecture guardrails and AI coding agent instructions
- [docs/guides/adding-a-feature.md](./docs/guides/adding-a-feature.md) — End-to-end vertical slice walkthrough
- [docs/guides/style-guide.md](./docs/guides/style-guide.md) — TypeScript, Oxlint, React, and low-mock testing conventions
- [docs/guides/architecture-and-modules.md](./docs/guides/architecture-and-modules.md) — Swapping runtimes and toggling opt-in modules
- [docs/guides/deployment-and-cutover.md](./docs/guides/deployment-and-cutover.md) — Production deployment guide
- [docs/adr/](./docs/adr/) — Architecture Decision Records (`ADR-0001` through `ADR-0007`)

## License

[MIT](./LICENSE)
