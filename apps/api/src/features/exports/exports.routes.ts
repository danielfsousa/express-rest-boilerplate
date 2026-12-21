import { createRoute, z } from '@hono/zod-openapi';
import {
  forbiddenErrorSchema,
  listStoreExportsResponseSchema,
  storeExportSchema,
  storeNotFoundErrorSchema,
  storeSlugSchema,
  unauthorizedErrorSchema,
} from '@starter/contracts';
import { exportFileNotFoundErrorSchema, exportNotFoundErrorSchema } from './exports.errors.ts';

const storeExportParamsSchema = z.object({
  storeSlug: storeSlugSchema,
});

const exportItemParamsSchema = z.object({
  storeSlug: storeSlugSchema,
  exportId: z.uuid(),
});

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
      content: { 'application/json': { schema: storeExportSchema } },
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
      content: { 'application/json': { schema: listStoreExportsResponseSchema } },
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
      content: { 'application/json': { schema: storeExportSchema } },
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
      description: 'Export or store not found',
      content: { 'application/json': { schema: exportNotFoundErrorSchema } },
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
        },
      },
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
      description: 'Export file or store not found',
      content: { 'application/json': { schema: exportFileNotFoundErrorSchema } },
    },
  },
});
