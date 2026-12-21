import { ENV } from 'varlock/env';

/**
 * Resolves the API base URL:
 * - Explicit `VITE_API_URL` always wins (production cross-origin deployments).
 * - In the browser during local dev, use `window.location.origin` so `/api/*`
 *   routes through Vite's same-origin proxy (preserving SameSite=Lax auth cookies).
 * - During SSR, use `PORTLESS_URL_API` so server loaders reach the worktree API.
 */
export function getApiBaseUrl(): string {
  if (ENV.VITE_API_URL) {
    return ENV.VITE_API_URL;
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return import.meta.env?.PORTLESS_URL_API || 'http://localhost';
}

/**
 * Resolves the interactive Scalar API docs href consistently across SSR and the
 * browser so server-rendered anchor attributes never diverge during hydration.
 */
export function getApiDocsUrl(): string {
  if (ENV.VITE_API_URL) {
    return `${ENV.VITE_API_URL.replace(/\/+$/, '')}/docs`;
  }
  return '/docs';
}
