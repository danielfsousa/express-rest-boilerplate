import { configureApiClient } from '@starter/api-client';
import { getApiBaseUrl } from './env.ts';

configureApiClient({ getBaseUrl: getApiBaseUrl });

/**
 * Single seam for the generated API SDK: configuring the base URL here guarantees every
 * hook the web app imports talks to `VITE_API_URL`.
 */
export * from '@starter/api-client';
