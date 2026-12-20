import { createRoute } from '@hono/zod-openapi';
import { healthLiveResponseSchema, healthReadyResponseSchema } from '@starter/contracts';

export const healthLiveRoute = createRoute({
  operationId: 'getHealthLive',
  method: 'get',
  path: '/live',
  tags: ['health'],
  summary: 'Liveness probe',
  responses: {
    200: {
      description: 'Process is alive',
      content: {
        'application/json': {
          schema: healthLiveResponseSchema,
        },
      },
    },
  },
});

export const healthReadyRoute = createRoute({
  operationId: 'getHealthReady',
  method: 'get',
  path: '/ready',
  tags: ['health'],
  summary: 'Readiness probe',
  responses: {
    200: {
      description: 'Database connection is healthy',
      content: {
        'application/json': {
          schema: healthReadyResponseSchema,
        },
      },
    },
    503: {
      description: 'Database connection is unavailable',
      content: {
        'application/json': {
          schema: healthReadyResponseSchema,
        },
      },
    },
  },
});
