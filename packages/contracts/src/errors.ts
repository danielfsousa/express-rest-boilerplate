import { z } from 'zod';

export const apiErrorTypeSchema = z.enum([
  'invalid_request_error',
  'authentication_error',
  'authorization_error',
  'billing_error',
  'rate_limit_error',
  'api_error',
]);

export type ApiErrorType = z.infer<typeof apiErrorTypeSchema>;

export const errorDetailSchema = z.object({
  field: z.string().optional(),
  code: z.string().optional(),
  message: z.string(),
});

export type ErrorDetail = z.infer<typeof errorDetailSchema>;

export const errorResponseSchema = z.object({
  error: z.object({
    type: apiErrorTypeSchema,
    code: z.string(),
    message: z.string(),
    details: z.array(errorDetailSchema).optional(),
    requestId: z.string().optional(),
  }),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
