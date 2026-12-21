import { formatErrorResponse } from '#/errors.ts';

export const orderNotFoundError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'order_not_found',
  message: 'Order not found',
});
