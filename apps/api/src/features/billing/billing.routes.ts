import { createRoute, z } from '@hono/zod-openapi';
import {
  forbiddenErrorSchema,
  storeBillingSummarySchema,
  storeNotFoundErrorSchema,
  unauthorizedErrorSchema,
  upgradeStoreResponseSchema,
} from '@starter/contracts';
import type { StoreBillingSummary, UpgradeStoreResponse } from '@starter/contracts';
import { API_ERROR_EXAMPLES } from '#/errors.ts';
import { storeNotFoundError } from '#/features/stores/stores.domain.ts';

const storeParamSchema = z.object({
  storeSlug: z.string().min(1).openapi({ example: 'acme-books' }),
});

const billingSummaryExample: StoreBillingSummary = {
  plan: 'free',
  status: 'active',
  publishedBookCount: 12,
  bookLimit: 25,
  stripeCustomerId: 'cus_Q9xExample123',
  stripeSubscriptionId: null,
};

const upgradeStoreExample: UpgradeStoreResponse = {
  plan: 'pro',
  status: 'incomplete',
  checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_a1b2c3d4',
};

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
      content: {
        'application/json': {
          schema: storeBillingSummarySchema,
          example: billingSummaryExample,
        },
      },
    },
    401: {
      description: 'Authentication required',
      content: {
        'application/json': {
          schema: unauthorizedErrorSchema,
          example: API_ERROR_EXAMPLES.unauthorized,
        },
      },
    },
    403: {
      description: 'Store membership required',
      content: {
        'application/json': {
          schema: forbiddenErrorSchema,
          example: API_ERROR_EXAMPLES.forbidden,
        },
      },
    },
    404: {
      description: 'Store not found',
      content: {
        'application/json': {
          schema: storeNotFoundErrorSchema,
          example: storeNotFoundError('acme-books'),
        },
      },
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
      content: {
        'application/json': {
          schema: upgradeStoreResponseSchema,
          example: upgradeStoreExample,
        },
      },
    },
    401: {
      description: 'Authentication required',
      content: {
        'application/json': {
          schema: unauthorizedErrorSchema,
          example: API_ERROR_EXAMPLES.unauthorized,
        },
      },
    },
    403: {
      description: 'Store membership required',
      content: {
        'application/json': {
          schema: forbiddenErrorSchema,
          example: API_ERROR_EXAMPLES.forbidden,
        },
      },
    },
    404: {
      description: 'Store not found',
      content: {
        'application/json': {
          schema: storeNotFoundErrorSchema,
          example: storeNotFoundError('acme-books'),
        },
      },
    },
  },
});
