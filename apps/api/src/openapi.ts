import { defineOpenAPIRoute } from '@hono/zod-openapi';
import type { OpenAPIRoute, RouteConfig, RouteHandler } from '@hono/zod-openapi';
import type { Env, MiddlewareHandler } from 'hono';

export function defineApiRoute<R extends RouteConfig, E extends Env>(def: {
  route: R;
  middleware: MiddlewareHandler<E>;
  handler: RouteHandler<R & { middleware: MiddlewareHandler<E> }>;
}): OpenAPIRoute<R & { middleware: MiddlewareHandler<E> }, Env, true>;
export function defineApiRoute<R extends RouteConfig>(def: {
  route: R;
  handler: RouteHandler<R>;
}): OpenAPIRoute<R, Env, true>;
export function defineApiRoute<R extends RouteConfig, E extends Env = Env>(def: {
  route: R;
  middleware?: MiddlewareHandler<E>;
  handler: RouteHandler<R, E>;
}) {
  if (def.middleware) {
    return defineOpenAPIRoute({
      route: { ...def.route, middleware: def.middleware },
      handler: def.handler,
      addRoute: true,
    });
  }
  return defineOpenAPIRoute({
    route: def.route,
    handler: def.handler,
    addRoute: true,
  });
}

export const OPENAPI_DOCUMENT_CONFIG = {
  openapi: '3.1.0',
  info: {
    title: 'typescript-blueprint API',
    version: '2.0.0',
    description: [
      'Full-stack TypeScript API built with **Hono**, **@hono/zod-openapi**, **Drizzle ORM** (PostgreSQL Row-Level Security), **Better Auth**, and **pg-boss**.',
      '',
      '### Authentication',
      'Protected endpoints use HTTP-only session cookies issued by Better Auth (`/api/auth/*`).',
      '',
      '### Multi-Tenancy',
      'Tenant-scoped routes under `/api/v1/stores/:storeSlug/*` enforce PostgreSQL Row-Level Security via `withStoreContext`.',
      '',
      '### Local Emulation',
      'Billing always uses the official Stripe SDK — pointed at `vercel-labs/emulate` in local development (`STRIPE_API_HOST` / `STRIPE_API_PORT`) and directly at `api.stripe.com` when configured with a Stripe test or live account. Transactional email supports Console, Resend, or Bird adapters.',
    ].join('\n'),
  },
  servers: [
    { url: '/', description: 'Current API server' },
    { url: 'https://api.typescript-blueprint.localhost', description: 'Portless local HTTPS' },
  ],
  tags: [
    { name: 'health', description: 'Liveness and database readiness probes' },
    { name: 'stores', description: 'Multi-tenant workspace & store management' },
    { name: 'books', description: 'Tenant-scoped catalog CRUD and cover uploads' },
    { name: 'orders', description: 'Customer checkout, order tracking, and fulfillment' },
    { name: 'exports', description: 'Asynchronous CSV exports via pg-boss and S3' },
    { name: 'billing', description: 'Stripe Checkout, subscriptions, webhooks, and plan limits' },
    { name: 'admin', description: 'Platform administration and user impersonation' },
  ],
};

export const SCALAR_DOCS_CONFIG = {
  url: '/openapi.json',
  pageTitle: 'typescript-blueprint — API Reference',
  theme: 'saturn' as const,
  layout: 'modern' as const,
  defaultHttpClient: {
    targetKey: 'js' as const,
    clientKey: 'fetch' as const,
  },
  customCss: `
    @import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Montserrat:wght@600;700&display=swap');
    :root {
      --scalar-font: 'Figtree', -apple-system, BlinkMacSystemFont, sans-serif;
      --scalar-font-code: 'JetBrains Mono', 'SF Mono', monospace;
    }
    .light-mode {
      --scalar-background-1: #fafafa;
      --scalar-background-2: #ffffff;
      --scalar-background-3: #f3f3f2;
      --scalar-color-1: #171717;
      --scalar-color-2: #4d4d4d;
      --scalar-color-3: #7d7d7d;
      --scalar-border-color: #ebebeb;
      --scalar-color-accent: #171717;
    }
    .dark-mode {
      --scalar-background-1: #111110;
      --scalar-background-2: #191918;
      --scalar-background-3: #262624;
      --scalar-color-1: #f5f5f4;
      --scalar-color-2: #b5b5b0;
      --scalar-color-3: #787873;
      --scalar-border-color: #2e2e2b;
      --scalar-color-accent: #f5f5f4;
    }
    h1, h2, h3 {
      font-family: 'Montserrat', 'Figtree', sans-serif !important;
      letter-spacing: -0.015em;
    }
  `,
};
