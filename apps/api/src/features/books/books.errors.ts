import { formatErrorResponse } from '#/errors.ts';

export const bookNotFoundError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'book_not_found',
  message: 'Book not found',
});

export const coverNotFoundError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'book_cover_not_found',
  message: 'Cover not found',
});

export const missingCoverFileError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'book_cover_missing',
  message: 'Missing file field in multipart form data',
});
