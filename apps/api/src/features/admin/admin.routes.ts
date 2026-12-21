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

const storeParamSchema = z.object({
  storeSlug: storeSlugSchema,
});

const userParamSchema = z.object({
  userId: z.string().min(1),
});

const userNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['not_found'],
});

export const getAdminOverviewRoute = createRoute({
  operationId: 'getAdminOverview',
  method: 'get',
  path: '/overview',
  tags: ['admin'],
  summary: 'Get SaaS platform overview across all tenant stores, subscriptions, and users',
  responses: {
    200: {
      description: 'Platform admin overview',
      content: { 'application/json': { schema: adminOverviewResponseSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Admin role required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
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
      content: { 'application/json': { schema: adminUpdateStorePlanSchema } },
    },
  },
  responses: {
    200: {
      description: 'Updated tenant store summary',
      content: { 'application/json': { schema: adminStoreSummarySchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Admin role required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'Store not found',
      content: { 'application/json': { schema: storeNotFoundErrorSchema } },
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
      content: { 'application/json': { schema: adminUpdateUserSchema } },
    },
  },
  responses: {
    200: {
      description: 'Updated user summary',
      content: { 'application/json': { schema: adminUserSummarySchema } },
    },
    400: {
      description: 'Invalid admin user mutation',
      content: { 'application/json': { schema: validationErrorSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Admin role required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'User not found',
      content: { 'application/json': { schema: userNotFoundErrorSchema } },
    },
  },
});
