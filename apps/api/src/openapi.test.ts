import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { errorResponseSchema } from '@starter/contracts';
import type { Env } from 'hono';
import { defineMiddleware } from 'hono/handler';
import { describe, expect, test } from 'vite-plus/test';
import { validationDefaultHook } from './errors.ts';
import { defineApiRoute } from './openapi.ts';

interface AuthEnv extends Env {
  Variables: {
    actor: string;
  };
}

const createItemRoute = createRoute({
  operationId: 'createTestItem',
  method: 'post',
  path: '/items/{itemId}',
  request: {
    params: z.object({ itemId: z.uuid() }),
    query: z.object({ dryRun: z.enum(['true', 'false']).default('false') }),
    body: {
      required: true,
      content: {
        'application/json': {
          schema: z.object({ title: z.string().min(1) }),
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Created',
      content: {
        'application/json': {
          schema: z.object({
            itemId: z.uuid(),
            title: z.string(),
            dryRun: z.boolean(),
            actor: z.string(),
          }),
        },
      },
    },
  },
});

const downloadRawRoute = createRoute({
  operationId: 'downloadTestRaw',
  method: 'get',
  path: '/raw',
  responses: {
    200: {
      description: 'Raw CSV',
      content: { 'text/csv': { schema: z.string() } },
    },
  },
});

describe('defineApiRoute', () => {
  test('extracts validated param/query/json, runs middleware, honors c.status, and passes through Response', async () => {
    const attachActor = defineMiddleware<AuthEnv>(async (c, next) => {
      c.set('actor', 'merchant-1');
      await next();
    });

    const app = new OpenAPIHono<Env>({ defaultHook: validationDefaultHook }).openapiRoutes([
      defineApiRoute({
        route: createItemRoute,
        middleware: attachActor,
        handler(c, { param, query, json }) {
          c.status(201);
          return {
            itemId: param.itemId,
            title: json.title,
            dryRun: query.dryRun === 'true',
            actor: c.get('actor'),
          };
        },
      }),
      defineApiRoute({
        route: downloadRawRoute,
        handler() {
          return new Response('id,title\n1,Dune\n', {
            status: 200,
            headers: { 'content-type': 'text/csv; charset=utf-8' },
          });
        },
      }),
    ]);

    const itemId = '550e8400-e29b-41d4-a716-446655440000';
    const createdRes = await app.request(`/items/${itemId}?dryRun=true`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Dune' }),
    });
    expect(createdRes.status).toBe(201);
    expect(await createdRes.json()).toEqual({
      itemId,
      title: 'Dune',
      dryRun: true,
      actor: 'merchant-1',
    });

    const invalidRes = await app.request('/items/not-a-uuid', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Dune' }),
    });
    expect(invalidRes.status).toBe(400);
    const invalidBody = errorResponseSchema.parse(await invalidRes.json());
    expect(invalidBody.error.code).toBe('validation_failed');
    expect(invalidBody.error.details?.[0]?.field).toBe('itemId');

    const rawRes = await app.request('/raw');
    expect(rawRes.status).toBe(200);
    expect(rawRes.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(await rawRes.text()).toBe('id,title\n1,Dune\n');
  });
});
