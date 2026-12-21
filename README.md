# typescript-blueprint

A production-ready, full-stack TypeScript monorepo starter built with **Hono 5**, **TanStack Start**, **Drizzle ORM** (`node-postgres` + PostgreSQL 17 Row-Level Security), **Better Auth**, **Tailwind CSS v4 + Base UI**, **Storybook 10**, **Sentry**, and **Vite+**.

## Highlights

- **Type-Safe API & Auto-Generated SDK:** Hono 5 + `@hono/zod-openapi` exports an OpenAPI 3.1 spec (`packages/contracts/openapi.json`) from a single declarative [routes.ts](./apps/api/src/routes.ts), serves interactive **Scalar** API docs at `/docs`, and generates `@starter/apikit` (typed TanStack Query v5 hooks, models, MSW v2 handlers) and `@starter/contracts/generated` Zod v4 schemas via **Orval** (`pnpm run api:sync`).
- **Modern Web Stack:** TanStack Start (SSR + file-based routing), React 19, TanStack Query, TanStack Form, TanStack Store, Paraglide i18n (`en`, `pt-BR`), polished empty states, and lazy-loaded Sentry error tracking.
- **Starter Stone Design System:** Tailwind CSS v4 + `@base-ui/react` primitives in `@starter/ui`, documented in [DESIGN.md](./DESIGN.md), browsable in Storybook 10 (`apps/storybook`), and shared as zero-dependency tokens with React Email templates (`@starter/email`).
- **Multi-Tenant PostgreSQL with RLS:** Drizzle ORM 1.0 (`node-postgres` / `pg`) + UUIDv7 keys + Row-Level Security enforced on `app_user` (`NOSUPERUSER NOBYPASSRLS`) via `withStoreContext` / `withStoreTransaction`.
- **Complete Auth, Security & Observability:** Better Auth (email/password, reset password, email verification, optional GitHub/Google OAuth, organizations, RBAC, admin impersonation), global `HttpError` handling, `secureHeaders`, `bodyLimit`, rate limiting, optional Cloudflare Turnstile, Pino structured logging, OpenTelemetry (OTLP), and optional **Sentry** across API, Worker, and Web.
- **Unified Developer & Agent CLI (`pnpm bp`):** `@starter/cli` (`packages/cli`) consolidates workspace setup, health diagnostics (`bp doctor --json`), route inspection (`bp routes --json`), vertical-slice scaffolding (`bp make:feature`), `mise.toml` version syncing (`bp sync:versions`), worktree-safe service execution (`bp env:exec`), and local emulators (`bp emulators`).
- **Zero-Config Local Emulation & Worktree Safety:** Local PostgreSQL 17 + Floci S3 (`compose.yml`) with dynamic ports, Console/Resend/Bird email adapters (`EMAIL_PROVIDER=console` default), real Stripe SDK pointed at `vercel-labs/emulate` locally (or directly at `api.stripe.com` with a Stripe test/live account), and worktree-prefixed local domains via **Portless**.
- **Unified Fast Tooling:** Node.js 26, Bun 1.5, pnpm 12, and k6 pinned in `mise.toml`, Vite+ (`vp fmt`, `vp lint`, `vp check`, `vp test`), Oxlint (`@cloudflare/oxlint-config`), `ls-lint`, **Varlock** typed `.env.schema` + secret scanning, **Lefthook** pre-commit hooks, **Renovate**, and GitHub Actions workflow lockfiles (`actions.lock`).

## Getting Started

Follow these steps to run and verify the full stack locally before deploying to a cloud provider.

### Prerequisites

1. **Toolchain via `mise`** (installs exact Node.js 26, Bun 1.5, pnpm 12, and k6 versions from `mise.toml`):
   ```bash
   mise install
   ```
2. **Docker** or **OrbStack** running locally (for PostgreSQL 17, Floci S3, and Testcontainers integration tests).
3. **Portless local proxy** (gives each git worktree its own conflict-free `*.localhost` URLs with no hardcoded ports):
   ```bash
   # Unprivileged proxy (no sudo required)
   pnpm run portless:ci
   # Or HTTPS proxy on port 443:
   # sudo portless proxy start --https
   ```

### 1. Bootstrap the Workspace

```bash
pnpm run setup
```

This installs dependencies, validates Varlock `.env.schema` files and generates typed `env.d.ts`, starts local PostgreSQL 17 and Floci S3 containers, runs Drizzle migrations, and seeds development data.

Verify your local environment health at any time:

```bash
pnpm bp doctor
```

### 2. Start Local Development

```bash
pnpm run dev:all
```

Or run services individually (URLs are dynamically scoped to your current git worktree):

| Service         | Command                  | Resolve Local URL                              |
| --------------- | ------------------------ | ---------------------------------------------- |
| Web App         | `pnpm run dev:web`       | `pnpm --silent run portless-cli get web`       |
| API Server      | `pnpm run dev:api`       | `pnpm --silent run portless-cli get api`       |
| API Docs        | (served by API)          | Append `/docs` to the API URL                  |
| OpenAPI 3.1     | (served by API)          | Append `/openapi.json` to the API URL          |
| Worker          | `pnpm run dev:worker`    | Background `pg-boss` consumer                  |
| Storybook       | `pnpm run storybook`     | `pnpm --silent run portless-cli get storybook` |
| Local Emulators | `pnpm run dev:emulators` | Bird + Stripe emulator URLs printed on startup |

### 3. Verify the App Locally

#### Interactive walkthrough

1. Open the Web App URL (`pnpm --silent run portless-cli get web`).
2. Browse the storefront catalog (`/s/default`), search books, switch locale (`en` / `pt-BR`), and place a test order.
3. Visit `/auth/sign-up` to register a merchant account, create a store, add/publish books, trigger a CSV catalog export, and verify real-time order updates.
4. Open the interactive Scalar API reference at `<API_URL>/docs` and inspect all routes via `pnpm bp routes`.
5. Run `pnpm run storybook` to verify `@starter/ui` (web & email) and `apps/web` component stories.

#### Automated verification suite

```bash
# 1. Format, type-aware lint, typecheck, filename conventions, and mise.toml sync
pnpm run check && pnpm run typecheck && pnpm run lint:ls && pnpm run lint:versions

# 2. Fast suite: Vitest unit/component/PBT + Tear MBT + EveryState TLA+ formal verification
pnpm run test:fast

# 3. Full Testcontainers integration suite (live Postgres 17 + RLS + Floci S3 + Stripe emulate + pg-boss + WebSockets)
pnpm run test:integration

# 4. Playwright E2E browser journeys
pnpm run test:e2e

# 5. Production builds (web SSR + packages + Storybook)
pnpm run build && pnpm run storybook:build

# 6. Optional k6 throughput benchmark & load test against your running local API
BASE_URL="$(pnpm --silent run portless-cli get api)" pnpm run test:bench
BASE_URL="$(pnpm --silent run portless-cli get api)" pnpm run test:load:smoke
```

### 4. Next: Deploy to a Cloud Provider

Once local verification passes, configure your production secrets (including optional `SENTRY_DSN` / `VITE_SENTRY_DSN` for error tracking) and follow [docs/guides/deployment-and-cutover.md](./docs/guides/deployment-and-cutover.md) and [`infra/terraform`](./infra/terraform/) to deploy to Cloudflare Workers, Neon PostgreSQL, and Render (Node.js or Bun 1.5 AOT Docker targets).

## Workspace Layout

```text
apps/
  api/        Hono 5 REST + declarative routes.ts + OpenAPI 3.1 + Scalar /docs + WebSockets + Better Auth
  web/        TanStack Start + React 19 + @starter/apikit + Starter Stone UI + Sentry
  storybook/  Shared Storybook for UI kit, email primitives, and web app components
  worker/     pg-boss background job worker (emails, CSV exports)
packages/
  apikit/     Orval-generated TanStack Query v5 hooks, TypeScript models, and MSW v2 handlers
  auth/       Shared Better Auth RBAC access control, roles (owner/admin/member), and permission helpers
  cli/        Unified @starter/cli (`pnpm bp`) and `create-typescript-blueprint` scaffolder
  contracts/  Canonical OpenAPI 3.1 spec, shared Zod schemas, and Orval-generated Zod v4 schemas
  db/         Drizzle ORM 1.0 (`pg`) schema, migrations, RLS helpers, repositories, Testcontainers harness
  email/      React Email templates + Console, Resend, Bird, and Noop mailers
  i18n/       Paraglide i18n messages (en, pt-BR)
  jobs/       pg-boss and inline job queue adapters
  runtime/    Runtime isolation adapters (Node.js, Bun, Cloudflare, S3, Pino, OTel, Sentry)
  ui/         Starter Stone UI kit (Tailwind CSS v4 + Base UI + web and email primitives)
load-tests/   k6 benchmarks, smoke checks, and storefront load tests
infra/
  terraform/  Cloudflare + Neon + Render infrastructure-as-code
docs/
  adr/        Architecture Decision Records (ADR-0001 through ADR-0008)
  guides/     Developer guides (style guide, adding a feature, architecture, deployment)
```

## Key Commands

| Command                     | Purpose                                                               |
| --------------------------- | --------------------------------------------------------------------- |
| `pnpm run setup`            | First-time workspace bootstrap (deps, env codegen, infra, migrations) |
| `pnpm bp doctor`            | Verify Node, pnpm, Bun, Varlock schema, `ls-lint`, and `mise.toml`    |
| `pnpm bp routes`            | List all documented OpenAPI endpoints (`--json` for scripts/agents)   |
| `pnpm bp make:feature <n>`  | Scaffold a new vertical-slice API feature                             |
| `pnpm run dev:all`          | Start Docker Compose infra + API + Web + Worker via Portless          |
| `pnpm run api:sync`         | Export `openapi.json` and regenerate `@starter/apikit` & Zod schemas  |
| `pnpm run check`            | Format + type-aware Oxlint + TypeScript check (cached via Vite Task)  |
| `pnpm run check:fix`        | Auto-format and check the entire monorepo                             |
| `pnpm run lint:ls`          | Enforce kebab-case filename and directory conventions (`ls-lint`)     |
| `pnpm run lint:versions`    | Verify all Node/Bun/pnpm pins match `mise.toml`                       |
| `pnpm run env:scan`         | Scan repository for leaked secrets via Varlock                        |
| `pnpm run test:fast`        | Unit + PBT + Tear MBT + EveryState TLA+ (no Docker required)          |
| `pnpm run test:integration` | Testcontainers PostgreSQL + Floci S3 + Stripe `emulate` integration   |
| `pnpm run test:e2e`         | Parallel Playwright E2E browser journeys                              |
| `pnpm run test:bench`       | k6 API throughput & latency benchmark                                 |
| `pnpm run build`            | Build all workspace packages and `apps/web`                           |
| `pnpm run storybook:build`  | Build static Storybook for UI kit, email, and web app components      |

## Configuration & Environment Schemas

Environment configuration is managed by **Varlock** using typed `.env.schema` files (zero `.env.example` drift):

- Root [`.env.schema`](./.env.schema): shared database, S3, email (`EMAIL_PROVIDER=console|resend|bird|noop`), telemetry, Sentry (`SENTRY_DSN`), and background-job settings.
- [`apps/api/.env.schema`](./apps/api/.env.schema): API port, Better Auth secret, Stripe credentials (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRO_PRICE_ID`) and optional `STRIPE_API_HOST` / `STRIPE_API_PORT` emulator override, optional OAuth, optional Turnstile, and Scalar docs toggle.

#### Using a Real Stripe Test / Demo Account Locally

By default in `local` mode, Stripe requests route to the local `vercel-labs/emulate` server (`pnpm run dev:emulators`, which prints `STRIPE_API_HOST`, `STRIPE_API_PORT`, and `STRIPE_API_PROTOCOL`). To point your local API at a real Stripe test/demo account instead, set these in `apps/api/.env.local` (and forward webhooks with `stripe listen --forward-to <API_URL>/api/v1/webhooks/stripe`):

```bash
STRIPE_API_HOST=
STRIPE_API_PORT=
STRIPE_API_PROTOCOL=https
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRO_PRICE_ID=price_...
```

- [`apps/web/.env.schema`](./apps/web/.env.schema): browser-safe `VITE_*` variables only (`VITE_API_URL`, `VITE_SENTRY_DSN`).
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
- [docs/guides/architecture-and-modules.md](./docs/guides/architecture-and-modules.md) — Swapping runtimes and configuring adapters
- [docs/guides/deployment-and-cutover.md](./docs/guides/deployment-and-cutover.md) — Production deployment guide
- [docs/adr/](./docs/adr/) — Architecture Decision Records (`ADR-0001` through `ADR-0008`)

## License

[MIT](./LICENSE)
