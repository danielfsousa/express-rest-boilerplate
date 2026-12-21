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
import type { CreateStoreInput, Store, UpdateStoreInput } from '@starter/contracts';
import { API_ERROR_EXAMPLES, formatErrorResponse } from '#/errors.ts';
import { storeNotFoundError } from './stores.errors.ts';

const storeSlugParamSchema = z.object({
  storeSlug: z.string().min(1).openapi({ example: 'acme-books' }),
});

const storeExample: Store = {
  id: 'org_01J9X8K2M4N5P6Q7R8S9T0V1W2',
  slug: 'acme-books',
  name: 'Acme Books',
  logo: null,
  lowStockThreshold: 5,
  role: 'owner',
};

const createStoreExample: CreateStoreInput = {
  name: 'Acme Books',
  slug: 'acme-books',
  lowStockThreshold: 5,
};

const updateStoreExample: UpdateStoreInput = {
  name: 'Acme Independent Books',
  lowStockThreshold: 10,
};

export const listStoresRoute = createRoute({
  operationId: 'listStores',
  method: 'get',
  path: '/',
  tags: ['stores'],
  summary: 'List stores for the authenticated merchant',
  responses: {
    200: {
      description: 'Stores list',
      content: {
        'application/json': {
          schema: storeListResponseSchema,
          example: { stores: [storeExample] },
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
      content: {
        'application/json': {
          schema: createStoreSchema,
          example: createStoreExample,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Store created',
      content: {
        'application/json': {
          schema: storeSchema,
          example: storeExample,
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
      description: 'Multi-tenancy disabled',
      content: {
        'application/json': {
          schema: forbiddenErrorSchema,
          example: API_ERROR_EXAMPLES.forbidden,
        },
      },
    },
    409: {
      description: 'Slug already exists',
      content: {
        'application/json': {
          schema: conflictErrorSchema,
          example: formatErrorResponse({
            type: 'invalid_request_error',
            code: 'conflict',
            message: 'A store with slug "acme-books" already exists',
          }),
        },
      },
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
      content: {
        'application/json': {
          schema: storeSchema,
          example: storeExample,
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
      content: {
        'application/json': {
          schema: updateStoreSchema,
          example: updateStoreExample,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated store',
      content: {
        'application/json': {
          schema: storeSchema,
          example: { ...storeExample, ...updateStoreExample },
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
      description: 'Owner role required',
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
