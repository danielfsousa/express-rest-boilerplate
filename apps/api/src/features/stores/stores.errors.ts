import type { ErrorResponse } from '@starter/contracts';
import { formatErrorResponse } from '#/errors.ts';

export function storeNotFoundError(storeSlug: string): ErrorResponse {
  const message = `Store "${storeSlug}" not found`;
  return formatErrorResponse({
    type: 'invalid_request_error',
    code: 'store_not_found',
    message,
    details: [{ field: 'storeSlug', code: 'store_not_found', message }],
  });
}
