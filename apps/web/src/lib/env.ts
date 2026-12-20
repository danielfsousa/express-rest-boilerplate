import { ENV } from 'varlock/env';

export function getApiBaseUrl(): string {
  return (
    ENV.VITE_API_URL ||
    import.meta.env?.PORTLESS_URL_API ||
    (typeof window === 'undefined' ? 'http://localhost' : window.location.origin)
  );
}
