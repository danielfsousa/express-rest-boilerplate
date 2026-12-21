import { formatErrorResponse } from '#/errors.ts';

export const exportNotFoundError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'export_not_found',
  message: 'Export not found',
});

export const exportFileNotFoundError = formatErrorResponse({
  type: 'invalid_request_error',
  code: 'export_file_not_found',
  message: 'Export file not found',
});
