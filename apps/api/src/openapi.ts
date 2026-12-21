import { defineOpenAPIRoute } from '@hono/zod-openapi';
import type { OpenAPIRoute, RouteConfig, RouteHandler } from '@hono/zod-openapi';
import type { Env, MiddlewareHandler } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ZodType, z } from 'zod';

type ParamOutput<R extends RouteConfig> = R['request'] extends { params: infer S extends ZodType }
  ? { param: z.output<S> }
  : object;

type QueryOutput<R extends RouteConfig> = R['request'] extends { query: infer S extends ZodType }
  ? { query: z.output<S> }
  : object;

type JsonOutput<R extends RouteConfig> = R['request'] extends {
  body: { content: { 'application/json': { schema: infer S extends ZodType } } };
}
  ? { json: z.output<S> }
  : object;

export type ApiRouteInput<R extends RouteConfig> = ParamOutput<R> & QueryOutput<R> & JsonOutput<R>;

type SuccessStatusOf<R extends RouteConfig> = 200 extends keyof R['responses']
  ? 200
  : 201 extends keyof R['responses']
    ? 201
    : 202 extends keyof R['responses']
      ? 202
      : never;

type SuccessJsonOf<R extends RouteConfig> =
  SuccessStatusOf<R> extends keyof R['responses']
    ? R['responses'][SuccessStatusOf<R>] extends {
        content: { 'application/json': { schema: infer S extends ZodType } };
      }
      ? z.input<S>
      : never
    : never;

type ApiRouteReturn<R extends RouteConfig, E extends Env> =
  | Awaited<ReturnType<RouteHandler<R, E>>>
  | SuccessJsonOf<R>;

type ApiRouteHandler<R extends RouteConfig, E extends Env = Env> = (
  c: Parameters<RouteHandler<R, E>>[0],
  input: ApiRouteInput<R>,
) => ApiRouteReturn<R, E> | Promise<ApiRouteReturn<R, E>>;

type ValidatedValue = object | string | number | boolean | null | undefined;

interface ValidatedInputBag {
  param?: ValidatedValue;
  query?: ValidatedValue;
  json?: ValidatedValue;
}

export function defineApiRoute<R extends RouteConfig, E extends Env>(def: {
  route: R;
  middleware: MiddlewareHandler<E>;
  handler: ApiRouteHandler<R & { middleware: MiddlewareHandler<E> }, E>;
}): OpenAPIRoute<R & { middleware: MiddlewareHandler<E> }, Env, true>;
export function defineApiRoute<R extends RouteConfig>(def: {
  route: R;
  handler: ApiRouteHandler<R, Env>;
}): OpenAPIRoute<R, Env, true>;
export function defineApiRoute<R extends RouteConfig, E extends Env = Env>(def: {
  route: R;
  middleware?: MiddlewareHandler<E>;
  handler: ApiRouteHandler<R, E>;
}) {
  const defaultStatus = resolveSuccessStatus(def.route);
  const wrappedHandler: RouteHandler<R, E> = (c) => {
    // @hono/zod-openapi's zValidator has already validated param/query/json against def.route.request.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const input = extractValidatedInput(def.route, c.req) as ApiRouteInput<R>;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return Promise.resolve(def.handler(c, input)).then((result) =>
      isResponseLike(result) ? result : c.json(result, defaultStatus),
    ) as ReturnType<RouteHandler<R, E>>;
  };

  if (def.middleware) {
    return defineOpenAPIRoute({
      route: { ...def.route, middleware: def.middleware },
      handler: wrappedHandler,
      addRoute: true,
    });
  }
  return defineOpenAPIRoute({
    route: def.route,
    handler: wrappedHandler,
    addRoute: true,
  });
}

function extractValidatedInput<R extends RouteConfig, E extends Env>(
  route: R,
  req: Parameters<RouteHandler<R, E>>[0]['req'],
): ValidatedInputBag {
  const input: ValidatedInputBag = {};
  if (route.request?.params) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    input.param = req.valid('param' as never) as ValidatedValue;
  }
  if (route.request?.query) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    input.query = req.valid('query' as never) as ValidatedValue;
  }
  if (route.request?.body?.content?.['application/json']) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    input.json = req.valid('json' as never) as ValidatedValue;
  }
  return input;
}

function resolveSuccessStatus(route: RouteConfig): ContentfulStatusCode {
  if (201 in route.responses) {
    return 201;
  }
  if (202 in route.responses) {
    return 202;
  }
  return 200;
}

function isResponseLike(value: unknown): value is Response {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'number' &&
    'headers' in value &&
    'arrayBuffer' in value &&
    typeof value.arrayBuffer === 'function'
  );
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
