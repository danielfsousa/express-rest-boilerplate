import { formatErrorResponse } from '#/errors.ts';

export const storeNotFoundError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'store_not_found',
  message: 'Store not found',
});
