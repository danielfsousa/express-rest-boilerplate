import { createErrorResponseSchema } from '@starter/contracts';
import type { ErrorResponse } from '@starter/contracts';
import { fail, formatErrorResponse } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

export interface BookEventMap {
  'book.low_stock': {
    storeId: string;
    bookId: string;
    sku: string;
    stock: number;
  };
}

export const ALLOWED_COVER_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

export const MAX_COVER_BYTES = 5 * 1024 * 1024;

export const bookNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found', 'book_not_found'],
});

export const coverNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found', 'book_cover_not_found'],
});

export const uploadCoverValidationErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['book_cover_missing', 'validation_error', 'validation_failed'],
});

export const missingCoverFileError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'book_cover_missing',
  message: 'Missing file field in multipart form data',
  details: [
    { field: 'file', code: 'book_cover_missing', message: 'A cover image file is required' },
  ],
});

export function bookNotFoundError(bookId: string): ErrorResponse {
  const message = `Book "${bookId}" not found`;
  return formatErrorResponse({
    type: 'invalid_request_error',
    code: 'book_not_found',
    message,
    details: [{ field: 'bookId', code: 'book_not_found', message }],
  });
}

export function coverNotFoundError(bookId: string): ErrorResponse {
  const message = `Cover for book "${bookId}" not found`;
  return formatErrorResponse({
    type: 'invalid_request_error',
    code: 'book_cover_not_found',
    message,
    details: [{ field: 'bookId', code: 'book_cover_not_found', message }],
  });
}

export function validateBookCoverFile(file: {
  type: string;
  size: number;
}): DomainResult<{ extension: string }, 'VALIDATION_ERROR' | 'PAYLOAD_TOO_LARGE'> {
  const extension = ALLOWED_COVER_TYPES.get(file.type);
  if (!extension) {
    return fail('VALIDATION_ERROR', 'Cover must be image/jpeg, image/png, or image/webp');
  }
  if (file.size > MAX_COVER_BYTES) {
    return fail('PAYLOAD_TOO_LARGE', 'Cover image exceeds 5 MB limit');
  }
  return { ok: true, extension };
}

export function canViewBook(book: { published: boolean }, isStoreMember: boolean): boolean {
  return isStoreMember || book.published;
}
