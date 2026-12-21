import { createRoute, z } from '@hono/zod-openapi';
import {
  forbiddenErrorSchema,
  listStoreExportsResponseSchema,
  storeExportSchema,
  storeNotFoundErrorSchema,
  storeSlugSchema,
  unauthorizedErrorSchema,
} from '@starter/contracts';
import type { StoreExport } from '@starter/contracts';
import { API_ERROR_EXAMPLES } from '#/errors.ts';
import { storeNotFoundError } from '#/features/stores/stores.domain.ts';
import {
  exportFileNotFoundError,
  exportFileNotFoundErrorSchema,
  exportNotFoundError,
  exportNotFoundErrorSchema,
} from './exports.domain.ts';

const EXAMPLE_EXPORT_ID = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

const storeExportParamsSchema = z.object({
  storeSlug: storeSlugSchema.meta({ example: 'acme-books' }),
});

const exportItemParamsSchema = z.object({
  storeSlug: storeSlugSchema.meta({ example: 'acme-books' }),
  exportId: z.uuid().openapi({ example: EXAMPLE_EXPORT_ID }),
});

const queuedExportExample: StoreExport = {
  id: EXAMPLE_EXPORT_ID,
  storeId: 'org_01J9X8K2M4N5P6Q7R8S9T0V1W2',
  requestedByUserId: 'usr_01J9X8K2M4N5P6Q7R8S9T0V1W2',
  status: 'queued',
  fileKey: null,
  downloadUrl: null,
  createdAt: '2026-01-15T12:00:00.000Z',
  completedAt: null,
};

const completedExportExample: StoreExport = {
  ...queuedExportExample,
  status: 'completed',
  fileKey: `stores/org_01J9X8K2M4N5P6Q7R8S9T0V1W2/exports/${EXAMPLE_EXPORT_ID}.csv`,
  downloadUrl: `/api/v1/stores/acme-books/exports/${EXAMPLE_EXPORT_ID}/download`,
  completedAt: '2026-01-15T12:00:04.000Z',
};

export const createBooksExportRoute = createRoute({
  operationId: 'createBooksExport',
  method: 'post',
  path: '/books',
  tags: ['exports'],
  request: {
    params: storeExportParamsSchema,
  },
  responses: {
    202: {
      description: 'Queued store book catalog CSV export',
      content: {
        'application/json': {
          schema: storeExportSchema,
          example: queuedExportExample,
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

export const listExportsRoute = createRoute({
  operationId: 'listStoreExports',
  method: 'get',
  path: '/',
  tags: ['exports'],
  request: {
    params: storeExportParamsSchema,
  },
  responses: {
    200: {
      description: 'List store exports',
      content: {
        'application/json': {
          schema: listStoreExportsResponseSchema,
          example: { items: [completedExportExample] },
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

export const getExportRoute = createRoute({
  operationId: 'getStoreExport',
  method: 'get',
  path: '/{exportId}',
  tags: ['exports'],
  request: {
    params: exportItemParamsSchema,
  },
  responses: {
    200: {
      description: 'Get store export status',
      content: {
        'application/json': {
          schema: storeExportSchema,
          example: completedExportExample,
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
      description: 'Export or store not found',
      content: {
        'application/json': {
          schema: exportNotFoundErrorSchema,
          example: exportNotFoundError(EXAMPLE_EXPORT_ID),
        },
      },
    },
  },
});

export const downloadExportRoute = createRoute({
  operationId: 'downloadStoreExport',
  method: 'get',
  path: '/{exportId}/download',
  tags: ['exports'],
  summary: 'Download completed CSV export file',
  request: {
    params: exportItemParamsSchema,
  },
  responses: {
    200: {
      description: 'CSV export file',
      content: {
        'text/csv': {
          schema: z.string(),
          example:
            'sku,title,author,priceCents,currency,stock,published\nDDIA-001,"Designing Data-Intensive Applications","Martin Kleppmann",4499,USD,18,true\n',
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
      description: 'Export file or store not found',
      content: {
        'application/json': {
          schema: exportFileNotFoundErrorSchema,
          example: exportFileNotFoundError(EXAMPLE_EXPORT_ID),
        },
      },
    },
  },
});
