import { errorResponseSchema } from '@starter/contracts';

export interface ApiClientConfig {
  /** Resolves the API origin lazily so SSR, browsers, and tests can each provide their own. */
  getBaseUrl: () => string;
}

const clientState: ApiClientConfig = { getBaseUrl: () => '' };

export function configureApiClient(config: ApiClientConfig): void {
  clientState.getBaseUrl = config.getBaseUrl;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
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

  const payload: unknown = await response.json();
  if (!response.ok) {
    const parsedError = errorResponseSchema.safeParse(payload);
    throw new ApiError(
      response.status,
      parsedError.success ? parsedError.data.error : 'Request failed',
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- response payload matches the OpenAPI schema Orval generated this client from
  return payload as T;
}
