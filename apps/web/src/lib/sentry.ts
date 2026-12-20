import { captureException, init } from '@sentry/react';
import { ENV } from 'varlock/env';

export interface WebSentryConfig {
  dsn?: string | undefined;
  environment?: string | undefined;
  tracesSampleRate?: number | undefined;
}

let webSentryInitialized = false;

export function initWebSentry(config?: WebSentryConfig): boolean {
  if (webSentryInitialized || typeof window === 'undefined') {
    return webSentryInitialized;
  }

  const dsn = (config?.dsn ?? ENV.VITE_SENTRY_DSN)?.trim();
  if (!dsn) {
    return false;
  }

  const environment = config?.environment ?? ENV.VITE_SENTRY_ENVIRONMENT ?? 'local';
  const rawSampleRate = config?.tracesSampleRate ?? ENV.VITE_SENTRY_TRACES_SAMPLE_RATE ?? 0;

  init({
    dsn,
    environment,
    tracesSampleRate: Number.isFinite(rawSampleRate) ? rawSampleRate : 0,
  });
  webSentryInitialized = true;
  return true;
}

export function captureWebException(
  error: unknown,
  context?: {
    source?: string | undefined;
    action?: string | undefined;
  },
): void {
  if (!webSentryInitialized) {
    return;
  }
  if (context) {
    captureException(error, { extra: context });
    return;
  }
  captureException(error);
}

export function getErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred.',
): string {
  if (typeof error === 'string' && error.trim().length > 0) {
    return error;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.trim().length > 0
  ) {
    return error.message;
  }
  return fallback;
}
