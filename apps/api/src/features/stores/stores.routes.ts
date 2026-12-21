import { createRoute, z } from '@hono/zod-openapi';
import {
  conflictErrorSchema,
  createStoreSchema,
  forbiddenErrorSchema,
  storeListResponseSchema,
  storeNotFoundErrorSchema,
  storeSchema,
  unauthorizedErrorSchema,
  updateStoreSchema,
} from '@starter/contracts';

const storeSlugParamSchema = z.object({
  storeSlug: z.string().min(1),
});

export const listStoresRoute = createRoute({
  operationId: 'listStores',
  method: 'get',
  path: '/',
  tags: ['stores'],
  summary: 'List stores for the authenticated merchant',
  responses: {
    200: {
      description: 'Stores list',
      content: { 'application/json': { schema: storeListResponseSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
  },
});

export const createStoreRoute = createRoute({
  operationId: 'createStore',
  method: 'post',
  path: '/',
  tags: ['stores'],
  summary: 'Create a store',
  request: {
    body: {
      required: true,
      content: { 'application/json': { schema: createStoreSchema } },
    },
  },
  responses: {
    201: {
      description: 'Store created',
      content: { 'application/json': { schema: storeSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Multi-tenancy disabled',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    409: {
      description: 'Slug already exists',
      content: { 'application/json': { schema: conflictErrorSchema } },
    },
  },
});

export const getStoreRoute = createRoute({
  operationId: 'getStore',
  method: 'get',
  path: '/{storeSlug}',
  tags: ['stores'],
  summary: 'Get public store details by slug',
  request: {
    params: storeSlugParamSchema,
  },
  responses: {
    200: {
      description: 'Store details',
      content: { 'application/json': { schema: storeSchema } },
    },
    404: {
      description: 'Store not found',
      content: { 'application/json': { schema: storeNotFoundErrorSchema } },
    },
  },
});

export const updateStoreRoute = createRoute({
  operationId: 'updateStore',
  method: 'patch',
  path: '/{storeSlug}',
  tags: ['stores'],
  summary: 'Update store settings (owner only)',
  request: {
    params: storeSlugParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: updateStoreSchema } },
    },
  },
  responses: {
    200: {
      description: 'Updated store',
      content: { 'application/json': { schema: storeSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    403: {
      description: 'Owner role required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'Store not found',
      content: { 'application/json': { schema: storeNotFoundErrorSchema } },
    },
  },
});
