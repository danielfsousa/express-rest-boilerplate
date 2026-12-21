import { createRoute, z } from '@hono/zod-openapi';
import {
  bookSchema,
  conflictErrorSchema,
  createBookSchema,
  deleteBookResponseSchema,
  forbiddenErrorSchema,
  listBooksQuerySchema,
  listBooksResponseSchema,
  payloadTooLargeErrorSchema,
  planLimitErrorSchema,
  storeNotFoundErrorSchema,
  unauthorizedErrorSchema,
  updateBookSchema,
  uploadCoverResponseSchema,
} from '@starter/contracts';
import {
  bookNotFoundErrorSchema,
  coverNotFoundErrorSchema,
  uploadCoverValidationErrorSchema,
} from './books.errors.ts';

const storeParamSchema = z.object({
  storeSlug: z.string().min(1),
});

const bookParamSchema = z.object({
  storeSlug: z.string().min(1),
  bookId: z.uuid(),
});

export const listBooksRoute = createRoute({
  operationId: 'listBooks',
  method: 'get',
  path: '/',
  tags: ['books'],
  summary: 'List books for a store',
  request: {
    params: storeParamSchema,
    query: listBooksQuerySchema,
  },
  responses: {
    200: {
      description: 'Paginated book list',
      content: { 'application/json': { schema: listBooksResponseSchema } },
    },
    404: {
      description: 'Store not found',
      content: { 'application/json': { schema: storeNotFoundErrorSchema } },
    },
  },
});

export const createBookRoute = createRoute({
  operationId: 'createBook',
  method: 'post',
  path: '/',
  tags: ['books'],
  summary: 'Create a book in a store',
  request: {
    params: storeParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: createBookSchema } },
    },
  },
  responses: {
    201: {
      description: 'Book created',
      content: { 'application/json': { schema: bookSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    402: {
      description: 'Store plan book limit reached',
      content: { 'application/json': { schema: planLimitErrorSchema } },
    },
    403: {
      description: 'Store membership required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'Store not found',
      content: { 'application/json': { schema: storeNotFoundErrorSchema } },
    },
    409: {
      description: 'Duplicate SKU in store',
      content: { 'application/json': { schema: conflictErrorSchema } },
    },
  },
});

export const getBookRoute = createRoute({
  operationId: 'getBook',
  method: 'get',
  path: '/{bookId}',
  tags: ['books'],
  summary: 'Get a single book by id',
  request: {
    params: bookParamSchema,
  },
  responses: {
    200: {
      description: 'Book details',
      content: { 'application/json': { schema: bookSchema } },
    },
    404: {
      description: 'Book or store not found',
      content: { 'application/json': { schema: bookNotFoundErrorSchema } },
    },
  },
});

export const updateBookRoute = createRoute({
  operationId: 'updateBook',
  method: 'patch',
  path: '/{bookId}',
  tags: ['books'],
  summary: 'Update a book in a store',
  request: {
    params: bookParamSchema,
    body: {
      required: true,
      content: { 'application/json': { schema: updateBookSchema } },
    },
  },
  responses: {
    200: {
      description: 'Updated book',
      content: { 'application/json': { schema: bookSchema } },
    },
    401: {
      description: 'Authentication required',
      content: { 'application/json': { schema: unauthorizedErrorSchema } },
    },
    402: {
      description: 'Store plan book limit reached',
      content: { 'application/json': { schema: planLimitErrorSchema } },
    },
    403: {
      description: 'Store membership required',
      content: { 'application/json': { schema: forbiddenErrorSchema } },
    },
    404: {
      description: 'Book or store not found',
      content: { 'application/json': { schema: bookNotFoundErrorSchema } },
    },
    409: {
      description: 'Duplicate SKU in store',
      content: { 'application/json': { schema: conflictErrorSchema } },
    },
  },
});

export const deleteBookRoute = createRoute({
  operationId: 'deleteBook',
  method: 'delete',
  path: '/{bookId}',
  tags: ['books'],
  summary: 'Delete a book from a store',
  request: {
    params: bookParamSchema,
  },
  responses: {
    200: {
      description: 'Book deleted',
      content: { 'application/json': { schema: deleteBookResponseSchema } },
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
      description: 'Book or store not found',
      content: { 'application/json': { schema: bookNotFoundErrorSchema } },
    },
  },
});

export const uploadBookCoverRoute = createRoute({
  operationId: 'uploadBookCover',
  method: 'post',
  path: '/{bookId}/cover',
  tags: ['books'],
  summary: 'Upload a book cover image',
  request: {
    params: bookParamSchema,
    body: {
      required: true,
      content: {
        'multipart/form-data': {
          schema: z.object({
            file: z.any().openapi({ type: 'string', format: 'binary' }),
          }),
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Cover uploaded',
      content: { 'application/json': { schema: uploadCoverResponseSchema } },
    },
    400: {
      description: 'Invalid cover file',
      content: { 'application/json': { schema: uploadCoverValidationErrorSchema } },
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
      description: 'Book or store not found',
      content: { 'application/json': { schema: bookNotFoundErrorSchema } },
    },
    413: {
      description: 'Cover exceeds 5 MB',
      content: { 'application/json': { schema: payloadTooLargeErrorSchema } },
    },
  },
});

export const getBookCoverRoute = createRoute({
  operationId: 'getBookCover',
  method: 'get',
  path: '/{bookId}/cover',
  tags: ['books'],
  summary: 'Get a book cover image',
  request: {
    params: bookParamSchema,
  },
  responses: {
    200: {
      description: 'Book cover image',
      content: {
        'image/*': {
          schema: z.string().openapi({ format: 'binary' }),
        },
      },
    },
    404: {
      description: 'Cover or store not found',
      content: { 'application/json': { schema: coverNotFoundErrorSchema } },
    },
  },
});
