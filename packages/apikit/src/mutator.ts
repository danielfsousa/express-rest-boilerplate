import { errorResponseSchema } from '@starter/contracts';
import type { ApiErrorType, ErrorDetail } from '@starter/contracts';

export interface ApiClientConfig {
  /** Resolves the API origin lazily so SSR, browsers, and tests can each provide their own. */
  getBaseUrl: () => string;
}

const clientState: ApiClientConfig = { getBaseUrl: () => '' };

export function configureApiClient(config: ApiClientConfig): void {
  clientState.getBaseUrl = config.getBaseUrl;
}

export interface ApiErrorOptions {
  type?: ApiErrorType | undefined;
  code?: string | undefined;
  details?: Array<ErrorDetail> | undefined;
  requestId?: string | undefined;
}

export class ApiError extends Error {
  readonly status: number;
  readonly type: ApiErrorType;
  readonly code: string;
  readonly details: ReadonlyArray<ErrorDetail>;
  readonly requestId?: string | undefined;

  constructor(status: number, message: string, options?: ApiErrorOptions) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.type = options?.type ?? 'api_error';
    this.code = options?.code ?? 'REQUEST_FAILED';
    this.details = options?.details ?? [];
    this.requestId = options?.requestId;
  }
}

/** Orval mutator: every generated operation funnels through this single fetch seam. */
export async function customFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const fullUrl = url.startsWith('http') ? url : `${clientState.getBaseUrl()}${url}`;
  const response = await globalThis.fetch(fullUrl, {
    ...options,
    credentials: 'include',
  });

  if (response.status === 204) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- 204 responses have no body
    return undefined as T;
  }

  const text = await response.text();
  let payload: unknown;
  let invalidJson = false;
  if (text.length > 0) {
    try {
      payload = JSON.parse(text);
    } catch {
      invalidJson = true;
    }
  }

  if (!response.ok) {
    const parsedError = errorResponseSchema.safeParse(payload);
    if (parsedError.success) {
      const { type, code, message, details, requestId } = parsedError.data.error;
      throw new ApiError(response.status, message, { type, code, details, requestId });
    }
    throw new ApiError(response.status, response.statusText || 'Request failed');
  }

  if (invalidJson) {
    throw new ApiError(response.status, 'Invalid JSON response from API', {
      code: 'INVALID_RESPONSE',
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- response payload matches the OpenAPI schema Orval generated this client from
  return payload as T;
}
