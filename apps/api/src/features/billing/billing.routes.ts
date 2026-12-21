import { createRoute, z } from '@hono/zod-openapi';
import {
  forbiddenErrorSchema,
  storeBillingSummarySchema,
  storeNotFoundErrorSchema,
  unauthorizedErrorSchema,
  upgradeStoreResponseSchema,
} from '@starter/contracts';

const storeParamSchema = z.object({
  storeSlug: z.string().min(1),
});

export const getStoreBillingRoute = createRoute({
  operationId: 'getStoreBilling',
  method: 'get',
  path: '/',
  tags: ['billing'],
  summary: 'Get store subscription plan and published-book usage',
  request: {
    params: storeParamSchema,
  },
  responses: {
    200: {
      description: 'Store billing summary',
      content: { 'application/json': { schema: storeBillingSummarySchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Store membership required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'Store not found',
      content: { 'application/json': { schema: storeNotFoundErrorSchema } },
    },
  },
});

export const upgradeStoreBillingRoute = createRoute({
  operationId: 'upgradeStoreBilling',
  method: 'post',
  path: '/upgrade',
  tags: ['billing'],
  summary: 'Upgrade store subscription to Pro',
  request: {
    params: storeParamSchema,
  },
  responses: {
    200: {
      description: 'Subscription upgraded',
      content: { 'application/json': { schema: upgradeStoreResponseSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Store membership required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'Store not found',
      content: { 'application/json': { schema: storeNotFoundErrorSchema } },
    },
  },
});
