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

export function createErrorResponseSchema<
  T extends ApiErrorType,
  const Codes extends readonly [string, ...Array<string>],
>(params: { type: T; codes: Codes }) {
  return z.object({
    error: z.object({
      type: z.literal(params.type),
      code: z.enum(params.codes),
      message: z.string(),
      details: z.array(errorDetailSchema).optional(),
      requestId: z.string().optional(),
    }),
  });
}

export const unauthorizedErrorSchema = createErrorResponseSchema({
  type: 'authentication_error',
  codes: ['unauthorized'],
});

export const forbiddenErrorSchema = createErrorResponseSchema({
  type: 'authorization_error',
  codes: ['forbidden'],
});

export const planLimitErrorSchema = createErrorResponseSchema({
  type: 'billing_error',
  codes: ['plan_limit_exceeded'],
});

export const conflictErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['conflict'],
});

export const validationErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['validation_failed', 'validation_error'],
});

export const payloadTooLargeErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['payload_too_large'],
});

export const storeNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found'],
});
