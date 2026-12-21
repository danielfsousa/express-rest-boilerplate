# Runtime and module configuration

This guide shows how to switch between Node.js 26 and Bun, use Cloudflare adapters, and configure the starter's always-on product modules.

## Swap between Node.js 26 and Bun

Application code in `apps/api` and `apps/worker` never imports `node:http` or `Bun.serve` directly. Instead, `packages/runtime` exports a single runtime contract (`serveHttp`, `createObjectStorage`, `createMemoryStorage`, `hashPassword`, `verifyPassword`, and `readEnv`) and resolves the implementation through `package.json` conditional exports:

```json
{
  "exports": {
    ".": {
      "bun": "./src/bun.ts",
      "node": "./src/node.ts",
      "default": "./src/node.ts"
    },
    "./cloudflare": "./src/cloudflare.ts"
  }
}
```

- To run the API or Worker on Node.js 26 (the default), execute `node --watch src/index.ts`. Node resolves `packages/runtime/src/node.ts`, which uses `@hono/node-server`, `@node-rs/argon2`, and `aws4fetch` over `fetch`.
- To run the API or Worker on Bun, execute `bun --watch src/index.ts`. Bun resolves `packages/runtime/src/bun.ts`, which uses `Bun.serve`, `Bun.password.hash` (Argon2id), and `Bun.S3Client`.

## Use Cloudflare adapters

`packages/runtime/src/cloudflare.ts` provides zero-dependency adapters for services included in the Cloudflare Free Tier. None of these adapters require the AWS SDK.

- **Cloudflare R2 via S3 API (from Node.js, Bun, or Render).** Use `createObjectStorage` from `@starter/runtime` with `S3_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com` and `S3_REGION=auto`.
- **Cloudflare R2 native Workers binding.** When running inside a Cloudflare Worker with an `R2Bucket` binding, call `createCloudflareR2BindingStorage({ bucket: env.MEDIA_BUCKET, publicBaseUrl })` from `@starter/runtime/cloudflare`. It implements the same `ObjectStorage` interface (`putObject`, `getObject`, `deleteObject`, `presignPut`, `presignGet`).
- **Cloudflare Workers KV cache.** Call `createCloudflareKvCache({ kv: env.CACHE_KV })` in production or `createMemoryCache()` in local tests to cache serialized responses behind the `KeyValueCache` interface (`get`, `getJson`, `set`, `setJson`, `delete`).
- **Cloudflare Turnstile bot protection.** Call `createTurnstileVerifier({ secretKey: env.TURNSTILE_SECRET_KEY })` in production or `createNoopBotVerifier()` in local development to validate client Turnstile tokens before account signup or guest checkout.

## Always-on product modules

The API and web app always include multi-store tenancy, billing, platform administration, English and Portuguese localization, and WebSocket updates. The web app does not have environment switches that hide these routes or controls.

- **Billing:** Always uses the official Stripe SDK (`stripe`). In local development, point `STRIPE_API_HOST` and `STRIPE_API_PORT` at the local Stripe HTTP emulator (`pnpm run dev:emulators`). Leave `STRIPE_API_HOST` empty and configure `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRO_PRICE_ID` to connect directly to a real Stripe test or live account. Free-plan published-book limits, Checkout sessions, and signed webhook settlement work identically in both environments.
- **Realtime:** `REALTIME_BROKER=memory` uses an in-process broker. Set `REALTIME_BROKER=postgres` to fan out WebSocket events through PostgreSQL `LISTEN` and `NOTIFY` across API instances.
- **Internationalization:** The locale switcher and localized transactional emails support `en` and `pt-BR` through `@starter/i18n`.
- **Multi-tenancy and administration:** Stores are scoped by slug and PostgreSQL RLS. The platform admin API and dashboard are mounted with role checks; visibility of admin controls depends on the authenticated user's role.

## Background jobs (`FEATURE_JOBS_ENABLED`)

Background jobs are separately configurable because the worker can run in the API process or as its own service. Set `WORKER_INLINE=true` to run `pg-boss` handlers inside the API process. Set `FEATURE_JOBS_ENABLED=false` to use the inline queue adapter instead of PostgreSQL-backed `pg-boss`.

To run jobs inline inside the API process without a separate worker deployment, keep `FEATURE_JOBS_ENABLED=true` and set:

```bash
WORKER_INLINE=true
```

To use the inline queue implementation for local development or constrained deployments, set:

```bash
FEATURE_JOBS_ENABLED=false
```
