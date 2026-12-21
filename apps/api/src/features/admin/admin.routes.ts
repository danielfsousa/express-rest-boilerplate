import { createRoute, z } from '@hono/zod-openapi';
import {
  adminOverviewResponseSchema,
  adminStoreSummarySchema,
  adminUpdateStorePlanSchema,
  adminUpdateUserSchema,
  adminUserSummarySchema,
  createErrorResponseSchema,
  forbiddenErrorSchema,
  storeNotFoundErrorSchema,
  storeSlugSchema,
  unauthorizedErrorSchema,
  validationErrorSchema,
} from '@starter/contracts';
import type {
  AdminOverviewResponse,
  AdminStoreSummary,
  AdminUpdateStorePlanInput,
  AdminUpdateUserInput,
  AdminUserSummary,
} from '@starter/contracts';
import { API_ERROR_EXAMPLES, formatErrorResponse } from '#/errors.ts';
import { storeNotFoundError } from '#/features/stores/stores.errors.ts';

const EXAMPLE_USER_ID = 'usr_01J9X8K2M4N5P6Q7R8S9T0V1W2';

const storeParamSchema = z.object({
  storeSlug: storeSlugSchema.meta({ example: 'acme-books' }),
});

const userParamSchema = z.object({
  userId: z.string().min(1).openapi({ example: EXAMPLE_USER_ID }),
});

const userNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['not_found'],
});

const adminStoreExample: AdminStoreSummary = {
  id: 'org_01J9X8K2M4N5P6Q7R8S9T0V1W2',
  slug: 'acme-books',
  name: 'Acme Books',
  plan: 'pro',
  subscriptionStatus: 'active',
  memberCount: 3,
  publishedBookCount: 42,
  orderCount: 128,
  revenueCents: 549_900,
  createdAt: '2026-01-10T09:00:00.000Z',
};

const adminUserExample: AdminUserSummary = {
  id: EXAMPLE_USER_ID,
  name: 'Grace Hopper',
  email: 'grace@example.com',
  role: 'user',
  banned: false,
  banReason: null,
  storeCount: 1,
  createdAt: '2026-01-10T08:45:00.000Z',
};

const adminOverviewExample: AdminOverviewResponse = {
  totalStores: 1,
  activeProStores: 1,
  totalUsers: 1,
  totalOrders: 128,
  totalRevenueCents: 549_900,
  stores: [adminStoreExample],
  users: [adminUserExample],
};

const updateStorePlanExample: AdminUpdateStorePlanInput = {
  plan: 'pro',
  status: 'active',
};

const updateUserExample: AdminUpdateUserInput = {
  role: 'admin',
  banned: false,
  banReason: null,
};

export const getAdminOverviewRoute = createRoute({
  operationId: 'getAdminOverview',
  method: 'get',
  path: '/overview',
  tags: ['admin'],
  summary: 'Get SaaS platform overview across all tenant stores, subscriptions, and users',
  responses: {
    200: {
      description: 'Platform admin overview',
      content: {
        'application/json': {
          schema: adminOverviewResponseSchema,
          example: adminOverviewExample,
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
      description: 'Admin role required',
      content: {
        'application/json': {
          schema: forbiddenErrorSchema,
          example: API_ERROR_EXAMPLES.forbidden,
        },
      },
    },
  },
});

export const updateAdminStorePlanRoute = createRoute({
  operationId: 'updateAdminStorePlan',
  method: 'patch',
  path: '/stores/{storeSlug}/plan',
  tags: ['admin'],
  summary: 'Override a tenant store subscription plan and status',
  request: {
    params: storeParamSchema,
    body: {
      content: {
        'application/json': {
          schema: adminUpdateStorePlanSchema,
          example: updateStorePlanExample,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated tenant store summary',
      content: {
        'application/json': {
          schema: adminStoreSummarySchema,
          example: adminStoreExample,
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
      description: 'Admin role required',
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

export const updateAdminUserRoute = createRoute({
  operationId: 'updateAdminUser',
  method: 'patch',
  path: '/users/{userId}',
  tags: ['admin'],
  summary: 'Update a user platform role or ban status',
  request: {
    params: userParamSchema,
    body: {
      content: {
        'application/json': {
          schema: adminUpdateUserSchema,
          example: updateUserExample,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated user summary',
      content: {
        'application/json': {
          schema: adminUserSummarySchema,
          example: { ...adminUserExample, role: 'admin' },
        },
      },
    },
    400: {
      description: 'Invalid admin user mutation',
      content: {
        'application/json': {
          schema: validationErrorSchema,
          example: formatErrorResponse({
            type: 'invalid_request_error',
            code: 'validation_error',
            message: 'Administrators cannot demote or ban their own account',
          }),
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
      description: 'Admin role required',
      content: {
        'application/json': {
          schema: forbiddenErrorSchema,
          example: API_ERROR_EXAMPLES.forbidden,
        },
      },
    },
    404: {
      description: 'User not found',
      content: {
        'application/json': {
          schema: userNotFoundErrorSchema,
          example: formatErrorResponse({
            type: 'invalid_request_error',
            code: 'not_found',
            message: `User "${EXAMPLE_USER_ID}" not found`,
          }),
        },
      },
    },
  },
});
