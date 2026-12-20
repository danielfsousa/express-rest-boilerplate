# Adding a Feature End-to-End

This guide walks through adding a complete vertical slice across the database, API, auto-generated TanStack Query SDK, web UI, and tests.

## 1. Define the Database Table & RLS Policy (`packages/db`)

1. Add the table definition in `packages/db/src/schema/` using Drizzle ORM (`pgTable`, UUIDv7 primary key, `store_id` foreign key for tenant-scoped tables).
2. Generate a SQL migration:
   ```bash
   pnpm --filter @starter/db db:generate
   ```
3. For tenant-scoped tables, add PostgreSQL Row-Level Security (`ENABLE ROW LEVEL SECURITY` + `CREATE POLICY ... USING (store_id = current_setting('app.current_store_id', true))`) to the migration.
4. Create a repository under `packages/db/src/repositories/` and register it inside `withStoreTransaction` / `withStoreContext`.

## 2. Add Shared Zod Contracts (`packages/contracts`)

1. Define request/response Zod schemas and inferred TypeScript types in `packages/contracts/src/<feature>.ts`.
2. Export them from `packages/contracts/src/index.ts`.

## 3. Build the API Feature (`apps/api`)

Create a vertical slice under `apps/api/src/features/<feature>/`:

- `<feature>.routes.ts`: OpenAPI 3.1 route definitions using `createRoute` from `@hono/zod-openapi` with unique `operationId` and `tags`.
- `<feature>.service.ts`: Pure business logic and repository calls wrapped in `withStoreTransaction(db, storeId, ...)`.
- `<feature>.handlers.ts`: Chained `OpenAPIHono` router mounting middleware (`createRequireMerchantStoreMiddleware`) and `.openapi(route, handler)`.
- Mount the router in `apps/api/src/app.ts` and register the route definitions in `apps/api/scripts/export-openapi.ts`.

## 4. Regenerate OpenAPI Spec & TanStack Query SDK

Run the single sync command to export `packages/contracts/openapi.json` and regenerate typed fetch functions, query keys, and React Query hooks in `packages/api-client/src/generated/` (import them in the web app through `#/lib/api.ts`):

```bash
pnpm run api:sync
```

Inspect your new endpoints immediately in Scalar at the `/docs` path on the API URL from `pnpm --silent run portless-cli get api`.

## 5. Build the Web Feature (`apps/web`)

Create a feature slice under `apps/web/src/features/<feature>/`:

- `hooks/use-<feature>.ts`: Thin wrapper around the generated Orval TanStack Query hooks and query key invalidation.
- `components/*.tsx`: Build UI with `@starter/ui` primitives (`PageShell`, `SectionCard`, `DataRow`, `Button`, `TextInput`, `Banner`, `StatusPill`) and Tailwind CSS v4 semantic utilities (`DESIGN.md`).
- `index.ts`: Public feature barrel (cross-feature imports must go through `index.ts`).
- Add routes under `apps/web/src/routes/` and regenerate `routeTree.gen.ts`:
  ```bash
  pnpm --filter @starter/web build
  ```

## 6. Write Low-Mock Tests & Verify

- **Backend integration test:** Add `apps/api/test/integration/<feature>.integration.test.ts` using `startTestPostgres()` (Testcontainers) and real HTTP requests against `createApp(...)`.
- **Frontend component test:** Add `apps/web/src/features/<feature>/components/*.test.tsx` using MSW + `renderWithAppProviders`.
- Run the full verification suite:
  ```bash
  pnpm run check && pnpm run lint:ls && pnpm run env:scan && pnpm run test
  ```
