import type { ContentfulStatusCode } from 'hono/utils/http-status';

const HTTP_ERROR_BRAND = Symbol.for('@starter/api/http-error');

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
