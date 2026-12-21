import { createErrorResponseSchema } from '@starter/contracts';
import type { ErrorResponse } from '@starter/contracts';
import { formatErrorResponse } from '#/errors.ts';

export const exportNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found', 'export_not_found'],
});

export const exportFileNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found', 'export_file_not_found'],
});

export function exportNotFoundError(exportId: string): ErrorResponse {
  const message = `Export "${exportId}" not found`;
  return formatErrorResponse({
    type: 'invalid_request_error',
    code: 'export_not_found',
    message,
    details: [{ field: 'exportId', code: 'export_not_found', message }],
  });
}

export function exportFileNotFoundError(exportId: string): ErrorResponse {
  const message = `Export file for "${exportId}" not found`;
  return formatErrorResponse({
    type: 'invalid_request_error',
    code: 'export_file_not_found',
    message,
    details: [{ field: 'exportId', code: 'export_file_not_found', message }],
  });
}
