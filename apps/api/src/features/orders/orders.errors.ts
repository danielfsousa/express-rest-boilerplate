import { createErrorResponseSchema } from '@starter/contracts';
import type { ErrorResponse } from '@starter/contracts';
import { formatErrorResponse } from '#/errors.ts';

export const orderNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found', 'order_not_found', 'not_found'],
});

export const createOrderNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found', 'not_found'],
});

export function orderNotFoundError(orderId: string): ErrorResponse {
  const message = `Order "${orderId}" not found`;
  return formatErrorResponse({
    type: 'invalid_request_error',
    code: 'order_not_found',
    message,
    details: [{ field: 'orderId', code: 'order_not_found', message }],
  });
}
