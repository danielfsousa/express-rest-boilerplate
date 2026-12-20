import { ENV } from 'varlock/env';

export interface WebSentryConfig {
  dsn?: string | undefined;
  environment?: string | undefined;
  tracesSampleRate?: number | undefined;
}

interface SentryBrowserModule {
  init(options: { dsn: string; environment: string; tracesSampleRate: number }): void;
  captureException(
    exception: unknown,
    hint?: { extra?: { source?: string | undefined; action?: string | undefined } },
  ): string;
}

let sentryModulePromise: Promise<SentryBrowserModule | null> | null = null;
let sentryInitialized = false;

export function initWebSentry(config?: WebSentryConfig): boolean {
  if (sentryInitialized || typeof window === 'undefined') {
    return sentryInitialized;
  }

  const dsn = (config?.dsn ?? ENV.VITE_SENTRY_DSN)?.trim();
  if (!dsn) {
    return false;
  }

  const environment = config?.environment ?? ENV.VITE_SENTRY_ENVIRONMENT ?? 'local';
  const rawSampleRate = config?.tracesSampleRate ?? ENV.VITE_SENTRY_TRACES_SAMPLE_RATE ?? 0;
  const tracesSampleRate = Number.isFinite(rawSampleRate) ? rawSampleRate : 0;

  sentryInitialized = true;
  sentryModulePromise = import('@sentry/react')
    .then((sentry) => {
      sentry.init({
        dsn,
        environment,
        tracesSampleRate,
      });
      return sentry;
    })
    .catch(() => null);

  return true;
}

export function captureWebException(
  error: unknown,
  context?: {
    source?: string | undefined;
    action?: string | undefined;
  },
): void {
  if (!sentryModulePromise) {
    return;
  }
  void sentryModulePromise
    .then((sentry) => {
      if (!sentry) {
        return;
      }
      if (context) {
        sentry.captureException(error, { extra: context });
        return;
      }
      sentry.captureException(error);
    })
    .catch(() => {});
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
