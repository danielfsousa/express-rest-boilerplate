import { captureException, flush, init } from '@sentry/node';
import type { RuntimeLogger } from './types.ts';

export { toErrorMessage } from './errors.ts';

export interface InitServerSentryOptions {
  dsn?: string | undefined;
  environment?: string | undefined;
  serviceName: string;
  tracesSampleRate?: number | undefined;
  logger?: RuntimeLogger | undefined;
}

export interface ServerSentryHandle {
  readonly enabled: boolean;
  flush(timeoutMs?: number): Promise<void>;
}

let sentryInitialized = false;

export function initServerSentry(options: InitServerSentryOptions): ServerSentryHandle {
  const dsn = options.dsn?.trim();
  if (!dsn) {
    return {
      enabled: false,
      flush: async () => {},
    };
  }

  init({
    dsn,
    environment: options.environment ?? 'local',
    tracesSampleRate: options.tracesSampleRate ?? 0,
    initialScope: {
      tags: { service: options.serviceName },
    },
  });
  sentryInitialized = true;
  options.logger?.info(
    { environment: options.environment ?? 'local', service: options.serviceName },
    'Sentry error tracking initialized',
  );

  return {
    enabled: true,
    flush: flushServerSentry,
  };
}

export async function flushServerSentry(timeoutMs = 2000): Promise<void> {
  if (!sentryInitialized) {
    return;
  }
  await flush(timeoutMs);
}

export function captureServerException(
  error: unknown,
  context?: {
    requestId?: string | undefined;
    method?: string | undefined;
    path?: string | undefined;
    jobName?: string | undefined;
    jobId?: string | undefined;
  },
): void {
  if (!sentryInitialized) {
    return;
  }
  if (context) {
    captureException(error, { extra: context });
    return;
  }
  captureException(error);
}
