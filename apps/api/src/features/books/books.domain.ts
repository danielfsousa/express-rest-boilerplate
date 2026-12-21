import { createErrorResponseSchema } from '@starter/contracts';
import type { ErrorResponse } from '@starter/contracts';
import { fail, formatErrorResponse, toErrorResponse } from '#/errors.ts';
import type { DomainFailure, DomainResult } from '#/errors.ts';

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

export const bookConflictErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['book_sku_taken', 'book_creation_failed'],
});

export const uploadCoverValidationErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['book_cover_missing', 'book_cover_type_unsupported', 'validation_failed'],
});

export const uploadCoverTooLargeErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['payload_too_large', 'book_cover_too_large'],
});

export const missingCoverFileError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'book_cover_missing',
  message: 'Missing file field in multipart form data',
  details: [
    { field: 'file', code: 'book_cover_missing', message: 'A cover image file is required' },
  ],
});

export function bookNotFoundFailure(bookId: string): DomainFailure<'NOT_FOUND'> {
  const message = `Book "${bookId}" not found`;
  return fail('NOT_FOUND', message, {
    errorCode: 'book_not_found',
    details: [{ field: 'bookId', code: 'book_not_found', message }],
  });
}

export function bookNotFoundError(bookId: string): ErrorResponse {
  return toErrorResponse(bookNotFoundFailure(bookId));
}

export function bookSkuTakenFailure(sku: string): DomainFailure<'CONFLICT'> {
  const message = `A book with SKU "${sku}" already exists in this store`;
  return fail('CONFLICT', message, {
    errorCode: 'book_sku_taken',
    details: [{ field: 'sku', code: 'book_sku_taken', message }],
  });
}

export function bookCreationFailedFailure(): DomainFailure<'CONFLICT'> {
  return fail('CONFLICT', 'Could not create book', { errorCode: 'book_creation_failed' });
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
    const message = 'Cover must be image/jpeg, image/png, or image/webp';
    return fail('VALIDATION_ERROR', message, {
      errorCode: 'book_cover_type_unsupported',
      details: [{ field: 'file', code: 'book_cover_type_unsupported', message }],
    });
  }
  if (file.size > MAX_COVER_BYTES) {
    const message = 'Cover image exceeds 5 MB limit';
    return fail('PAYLOAD_TOO_LARGE', message, {
      errorCode: 'book_cover_too_large',
      details: [{ field: 'file', code: 'book_cover_too_large', message }],
    });
  }
  return { ok: true, extension };
}

export function canViewBook(book: { published: boolean }, isStoreMember: boolean): boolean {
  return isStoreMember || book.published;
}
