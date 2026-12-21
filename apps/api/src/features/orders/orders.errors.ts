import type { ErrorResponse } from '@starter/contracts';
import { formatErrorResponse } from '#/errors.ts';

export function orderNotFoundError(orderId: string): ErrorResponse {
  const message = `Order "${orderId}" not found`;
  return formatErrorResponse({
    type: 'invalid_request_error',
    code: 'order_not_found',
    message,
    details: [{ field: 'orderId', code: 'order_not_found', message }],
  });
}
