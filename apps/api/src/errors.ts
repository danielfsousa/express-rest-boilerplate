import type { ApiErrorType, ErrorDetail, ErrorResponse } from '@starter/contracts';
import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ZodError } from 'zod';

const HTTP_ERROR_BRAND = Symbol.for('@starter/api/http-error');
const DOMAIN_ERROR_BRAND = Symbol.for('@starter/api/domain-error');

export type DomainErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'PLAN_LIMIT_EXCEEDED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'SERVICE_UNAVAILABLE';

/**
 * A transport-agnostic business failure. `code` is the coarse category that the route boundary
 * maps to an HTTP status and `error.type`; `errorCode` is the specific, Stripe-style snake_case
 * identifier clients branch on (`book_sku_taken`, `order_transition_invalid`).
 */
export interface DomainFailure<C extends DomainErrorCode = DomainErrorCode> {
  readonly ok: false;
  readonly code: C;
  readonly errorCode: string;
  readonly message: string;
  readonly details: ReadonlyArray<ErrorDetail>;
}

export type DomainResult<T, C extends DomainErrorCode = DomainErrorCode> =
  | ({ readonly ok: true } & T)
  | DomainFailure<C>;

export interface DomainError<C extends DomainErrorCode = DomainErrorCode> extends Error {
  readonly [DOMAIN_ERROR_BRAND]: true;
  readonly code: C;
  readonly errorCode: string;
  readonly details: ReadonlyArray<ErrorDetail>;
}

export const DOMAIN_ERROR_HTTP_STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  PLAN_LIMIT_EXCEEDED: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  SERVICE_UNAVAILABLE: 503,
} as const satisfies Record<DomainErrorCode, ContentfulStatusCode>;

export const DOMAIN_ERROR_TYPE: Record<DomainErrorCode, ApiErrorType> = {
  VALIDATION_ERROR: 'invalid_request_error',
  UNAUTHORIZED: 'authentication_error',
  PLAN_LIMIT_EXCEEDED: 'billing_error',
  FORBIDDEN: 'authorization_error',
  NOT_FOUND: 'invalid_request_error',
  CONFLICT: 'invalid_request_error',
  PAYLOAD_TOO_LARGE: 'invalid_request_error',
  SERVICE_UNAVAILABLE: 'api_error',
};

export const API_ERROR_EXAMPLES = {
  unauthorized: {
    error: {
      type: 'authentication_error',
      code: 'unauthorized',
      message: 'Authentication required',
    },
  },
  forbidden: {
    error: {
      type: 'authorization_error',
      code: 'forbidden',
      message: 'You do not have permission to perform this action',
    },
  },
  planLimitExceeded: {
    error: {
      type: 'billing_error',
      code: 'plan_limit_exceeded',
      message: 'Free plan is limited to 25 published books. Upgrade to Pro for unlimited books.',
    },
  },
  payloadTooLarge: {
    error: {
      type: 'invalid_request_error',
      code: 'payload_too_large',
      message: 'Payload too large (max 5 MB)',
    },
  },
} as const satisfies Record<string, ErrorResponse>;

export interface FormatErrorParams {
  type?: ApiErrorType | undefined;
  code: string;
  message: string;
  details?: Array<ErrorDetail> | undefined;
  requestId?: string | undefined;
}

export function formatErrorResponse({
  type,
  code,
  message,
  details,
  requestId,
}: FormatErrorParams): ErrorResponse {
  const error: ErrorResponse['error'] = {
    type: type ?? resolveErrorType(code),
    code: code.toLowerCase(),
    message,
  };
  if (details && details.length > 0) {
    error.details = details;
  }
  if (requestId) {
    error.requestId = requestId;
  }
  return { error };
}

export function formatZodErrorDetails(zodError: ZodError): Array<ErrorDetail> {
  return zodError.issues.map((issue) => {
    const field = issue.path.map(String).join('.');
    const detail: ErrorDetail = {
      code: issue.code,
      message: issue.message,
    };
    if (field.length > 0) {
      detail.field = field;
    }
    return detail;
  });
}

export function validationDefaultHook(
  result: { success: true; data: unknown } | { success: false; error: ZodError },
  c: Context,
) {
  if (!result.success) {
    const requestId = c.req.header('x-request-id');
    return c.json(
      formatErrorResponse({
        type: 'invalid_request_error',
        code: 'validation_failed',
        message: 'Request validation failed',
        details: formatZodErrorDetails(result.error),
        requestId,
      }),
      400,
    );
  }
}

export interface FailOptions {
  /** Specific error identifier. Defaults to the lowercased category (`conflict`, `not_found`). */
  errorCode?: string | undefined;
  details?: ReadonlyArray<ErrorDetail> | undefined;
}

export function fail<C extends DomainErrorCode>(
  code: C,
  message: string,
  options: FailOptions = {},
): DomainFailure<C> {
  return {
    ok: false,
    code,
    errorCode: options.errorCode ?? code.toLowerCase(),
    message,
    details: options.details ?? [],
  };
}

/** Serializes a domain failure into the public error envelope. */
export function toErrorResponse(
  failure: {
    code: DomainErrorCode;
    errorCode: string;
    message: string;
    details: ReadonlyArray<ErrorDetail>;
  },
  requestId?: string,
): ErrorResponse {
  return formatErrorResponse({
    type: DOMAIN_ERROR_TYPE[failure.code],
    code: failure.errorCode,
    message: failure.message,
    details: [...failure.details],
    requestId,
  });
}

export function createDomainError<C extends DomainErrorCode>(
  code: C,
  message: string,
  options: FailOptions = {},
): DomainError<C> {
  const baseError = new Error(message);
  baseError.name = 'DomainError';
  return Object.assign(baseError, {
    [DOMAIN_ERROR_BRAND]: true as const,
    code,
    errorCode: options.errorCode ?? code.toLowerCase(),
    details: options.details ?? [],
  });
}

/** Re-throws a failure inside a transaction so the transaction rolls back. */
export function failureToError<C extends DomainErrorCode>(
  failure: DomainFailure<C>,
): DomainError<C> {
  return createDomainError(failure.code, failure.message, {
    errorCode: failure.errorCode,
    details: failure.details,
  });
}

export function isDomainError(value: unknown): value is DomainError {
  return (
    typeof value === 'object' &&
    value !== null &&
    DOMAIN_ERROR_BRAND in value &&
    (value as { [DOMAIN_ERROR_BRAND]?: unknown })[DOMAIN_ERROR_BRAND] === true
  );
}

/** Maps a transport-agnostic domain error code to its HTTP status at the route boundary. */
export function toHttpStatus<C extends DomainErrorCode>(
  code: C,
): (typeof DOMAIN_ERROR_HTTP_STATUS)[C] {
  return DOMAIN_ERROR_HTTP_STATUS[code];
}

export interface HttpError extends Error {
  readonly [HTTP_ERROR_BRAND]: true;
  readonly status: ContentfulStatusCode;
  readonly code?: string;
}

export interface CreateHttpErrorParams {
  status: ContentfulStatusCode;
  message: string;
  code?: string;
}

export function createHttpError({ status, message, code }: CreateHttpErrorParams): HttpError {
  const baseError = new Error(message);
  baseError.name = 'HttpError';
  const extras: {
    [HTTP_ERROR_BRAND]: true;
    status: ContentfulStatusCode;
    code?: string;
  } =
    code !== undefined
      ? { [HTTP_ERROR_BRAND]: true, status, code }
      : { [HTTP_ERROR_BRAND]: true, status };
  return Object.assign(baseError, extras);
}

export function isHttpError(value: unknown): value is HttpError {
  return (
    typeof value === 'object' &&
    value !== null &&
    HTTP_ERROR_BRAND in value &&
    (value as { [HTTP_ERROR_BRAND]?: unknown })[HTTP_ERROR_BRAND] === true
  );
}

export function badRequest(message: string, code?: string): HttpError {
  return code !== undefined
    ? createHttpError({ status: 400, message, code })
    : createHttpError({ status: 400, message });
}

export function unauthorized(message = 'Authentication required', code?: string): HttpError {
  return code !== undefined
    ? createHttpError({ status: 401, message, code })
    : createHttpError({ status: 401, message });
}

export function paymentRequired(message: string, code?: string): HttpError {
  return code !== undefined
    ? createHttpError({ status: 402, message, code })
    : createHttpError({ status: 402, message });
}

export function forbidden(message = 'Forbidden', code?: string): HttpError {
  return code !== undefined
    ? createHttpError({ status: 403, message, code })
    : createHttpError({ status: 403, message });
}

export function notFound(message: string, code?: string): HttpError {
  return code !== undefined
    ? createHttpError({ status: 404, message, code })
    : createHttpError({ status: 404, message });
}

export function conflict(message: string, code?: string): HttpError {
  return code !== undefined
    ? createHttpError({ status: 409, message, code })
    : createHttpError({ status: 409, message });
}

export function serviceUnavailable(message: string, code?: string): HttpError {
  return code !== undefined
    ? createHttpError({ status: 503, message, code })
    : createHttpError({ status: 503, message });
}

function resolveErrorType(code: string): ApiErrorType {
  const upper = code.toUpperCase();
  if (isDomainErrorCode(upper)) {
    return DOMAIN_ERROR_TYPE[upper];
  }
  if (upper === 'RATE_LIMITED') {
    return 'rate_limit_error';
  }
  if (upper === 'INTERNAL_ERROR') {
    return 'api_error';
  }
  return 'invalid_request_error';
}

function isDomainErrorCode(code: string): code is DomainErrorCode {
  return code in DOMAIN_ERROR_TYPE;
}
