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
import type { Book, CreateBookInput, UpdateBookInput } from '@starter/contracts';
import { API_ERROR_EXAMPLES, formatErrorResponse } from '#/errors.ts';
import { storeNotFoundError } from '#/features/stores/stores.errors.ts';
import {
  bookNotFoundError,
  bookNotFoundErrorSchema,
  coverNotFoundError,
  coverNotFoundErrorSchema,
  missingCoverFileError,
  uploadCoverValidationErrorSchema,
} from './books.errors.ts';

const EXAMPLE_BOOK_ID = '550e8400-e29b-41d4-a716-446655440000';

const storeParamSchema = z.object({
  storeSlug: z.string().min(1).openapi({ example: 'acme-books' }),
});

const bookParamSchema = z.object({
  storeSlug: z.string().min(1).openapi({ example: 'acme-books' }),
  bookId: z.uuid().openapi({ example: EXAMPLE_BOOK_ID }),
});

const bookExample: Book = {
  id: EXAMPLE_BOOK_ID,
  storeId: 'org_01J9X8K2M4N5P6Q7R8S9T0V1W2',
  sku: 'DDIA-001',
  title: 'Designing Data-Intensive Applications',
  author: 'Martin Kleppmann',
  description: 'The big ideas behind reliable, scalable, and maintainable systems.',
  priceCents: 4499,
  currency: 'USD',
  stock: 18,
  coverKey: 'stores/org_01J9X8K2M4N5P6Q7R8S9T0V1W2/books/550e8400/cover.png',
  coverUrl: `/api/v1/stores/acme-books/books/${EXAMPLE_BOOK_ID}/cover`,
  published: true,
  createdAt: '2026-01-15T10:30:00.000Z',
  updatedAt: '2026-01-15T10:30:00.000Z',
};

const createBookExample: CreateBookInput = {
  sku: 'DDIA-001',
  title: 'Designing Data-Intensive Applications',
  author: 'Martin Kleppmann',
  description: 'The big ideas behind reliable, scalable, and maintainable systems.',
  priceCents: 4499,
  currency: 'USD',
  stock: 18,
  published: true,
};

const updateBookExample: UpdateBookInput = {
  priceCents: 3999,
  stock: 25,
};

const duplicateSkuErrorExample = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'conflict',
  message: 'A book with SKU "DDIA-001" already exists in this store',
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
      content: {
        'application/json': {
          schema: listBooksResponseSchema,
          example: { books: [bookExample], total: 1, limit: 20, offset: 0 },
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
      content: {
        'application/json': {
          schema: createBookSchema,
          example: createBookExample,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Book created',
      content: {
        'application/json': {
          schema: bookSchema,
          example: bookExample,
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
    402: {
      description: 'Store plan book limit reached',
      content: {
        'application/json': {
          schema: planLimitErrorSchema,
          example: API_ERROR_EXAMPLES.planLimitExceeded,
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
    409: {
      description: 'Duplicate SKU in store',
      content: {
        'application/json': {
          schema: conflictErrorSchema,
          example: duplicateSkuErrorExample,
        },
      },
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
      content: {
        'application/json': {
          schema: bookSchema,
          example: bookExample,
        },
      },
    },
    404: {
      description: 'Book or store not found',
      content: {
        'application/json': {
          schema: bookNotFoundErrorSchema,
          example: bookNotFoundError(EXAMPLE_BOOK_ID),
        },
      },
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
      content: {
        'application/json': {
          schema: updateBookSchema,
          example: updateBookExample,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Updated book',
      content: {
        'application/json': {
          schema: bookSchema,
          example: { ...bookExample, ...updateBookExample },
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
    402: {
      description: 'Store plan book limit reached',
      content: {
        'application/json': {
          schema: planLimitErrorSchema,
          example: API_ERROR_EXAMPLES.planLimitExceeded,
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
      description: 'Book or store not found',
      content: {
        'application/json': {
          schema: bookNotFoundErrorSchema,
          example: bookNotFoundError(EXAMPLE_BOOK_ID),
        },
      },
    },
    409: {
      description: 'Duplicate SKU in store',
      content: {
        'application/json': {
          schema: conflictErrorSchema,
          example: duplicateSkuErrorExample,
        },
      },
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
      content: {
        'application/json': {
          schema: deleteBookResponseSchema,
          example: { deleted: true },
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
      description: 'Book or store not found',
      content: {
        'application/json': {
          schema: bookNotFoundErrorSchema,
          example: bookNotFoundError(EXAMPLE_BOOK_ID),
        },
      },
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
      content: {
        'application/json': {
          schema: uploadCoverResponseSchema,
          example: {
            coverKey: 'stores/org_01J9X8K2M4N5P6Q7R8S9T0V1W2/books/550e8400/cover.png',
            coverUrl: `/api/v1/stores/acme-books/books/${EXAMPLE_BOOK_ID}/cover`,
          },
        },
      },
    },
    400: {
      description: 'Invalid cover file',
      content: {
        'application/json': {
          schema: uploadCoverValidationErrorSchema,
          example: missingCoverFileError,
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
      description: 'Book or store not found',
      content: {
        'application/json': {
          schema: bookNotFoundErrorSchema,
          example: bookNotFoundError(EXAMPLE_BOOK_ID),
        },
      },
    },
    413: {
      description: 'Cover exceeds 5 MB',
      content: {
        'application/json': {
          schema: payloadTooLargeErrorSchema,
          example: API_ERROR_EXAMPLES.payloadTooLarge,
        },
      },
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
      content: {
        'application/json': {
          schema: coverNotFoundErrorSchema,
          example: coverNotFoundError(EXAMPLE_BOOK_ID),
        },
      },
    },
  },
});
