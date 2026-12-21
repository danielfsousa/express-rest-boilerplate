import { createErrorResponseSchema } from '@starter/contracts';
import type { ErrorResponse } from '@starter/contracts';
import { formatErrorResponse } from '#/errors.ts';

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
