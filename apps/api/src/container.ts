import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Database } from '@starter/db';
import type { JobQueue } from '@starter/jobs';
import type { BotVerifier } from '@starter/runtime/cloudflare';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import type { ObjectStorage } from '@starter/runtime/storage';
import type { DbClient, RuntimeLogger, WebSocketAdapter } from '@starter/runtime/types';
import type Stripe from 'stripe';
import { createDomainEventBus } from './events.ts';
import type { DomainEventBus } from './events.ts';
import type { AuthInstance } from './features/auth/auth.service.ts';
import {
  createMemoryPaymentGateway,
  createStripePaymentGateway,
} from './features/billing/billing.service.ts';
import type { PaymentGateway } from './features/billing/billing.service.ts';

export interface AppFeatures {
  readonly multiTenancy: boolean;
  readonly admin: boolean;
  readonly i18n: boolean;
  readonly billing: boolean;
  readonly realtime: boolean;
  readonly rateLimit: boolean;
  readonly apiDocs: boolean;
}

export interface AppConfig {
  readonly webOrigin: string;
  readonly trustedOrigins: ReadonlyArray<string>;
  readonly stripeWebhookSecret: string;
  readonly stripeProPriceId: string;
  readonly turnstileSecretKey?: string | undefined;
}

/**
 * Goravel-inspired lightweight application container.
 *
 * Keeps service wiring explicit, immutable, and isolate-safe (no process-global
 * singletons that leak across parallel tests or Cloudflare Workers isolates).
 */
export interface AppContainer {
  readonly dbHealth: DbClient;
  readonly logger: RuntimeLogger;
  readonly db?: Database | undefined;
  readonly auth?: AuthInstance | undefined;
  readonly storage?: ObjectStorage | undefined;
  readonly jobQueue?: JobQueue | undefined;
  readonly realtimeBroker?: RealtimeBroker | undefined;
  readonly stripeClient?: Stripe | undefined;
  readonly paymentGateway: PaymentGateway;
  readonly botVerifier?: BotVerifier | undefined;
  readonly events: DomainEventBus;
  readonly features: AppFeatures;
  readonly config: AppConfig;
  readonly onWebSocketAdapter?: ((adapter: WebSocketAdapter) => void) | undefined;
}

export interface ServiceProvider {
  readonly name: string;
  register(app: OpenAPIHono, container: AppContainer): void;
}

export interface CreateContainerOptions {
  dbHealth: DbClient;
  logger: RuntimeLogger;
  db?: Database;
  auth?: AuthInstance;
  storage?: ObjectStorage;
  jobQueue?: JobQueue | undefined;
  realtimeEnabled?: boolean | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  onWebSocketAdapter?: ((adapter: WebSocketAdapter) => void) | undefined;
  multiTenancyEnabled?: boolean;
  adminEnabled?: boolean;
  i18nEnabled?: boolean;
  billingEnabled?: boolean;
  stripeClient?: Stripe | undefined;
  paymentGateway?: PaymentGateway | undefined;
  stripeWebhookSecret?: string;
  stripeProPriceId?: string;
  webOrigin?: string;
  trustedOrigins?: Array<string>;
  rateLimitEnabled?: boolean;
  turnstileSecretKey?: string | undefined;
  botVerifier?: BotVerifier | undefined;
  apiDocsEnabled?: boolean;
  events?: DomainEventBus | undefined;
}

export function createContainer(options: CreateContainerOptions): AppContainer {
  const paymentGateway =
    options.paymentGateway ??
    (options.stripeClient
      ? createStripePaymentGateway(options.stripeClient)
      : createMemoryPaymentGateway());

  return {
    dbHealth: options.dbHealth,
    logger: options.logger,
    db: options.db,
    auth: options.auth,
    storage: options.storage,
    jobQueue: options.jobQueue,
    realtimeBroker: options.realtimeBroker,
    stripeClient: options.stripeClient,
    paymentGateway,
    botVerifier: options.botVerifier,
    events: options.events ?? createDomainEventBus(),
    onWebSocketAdapter: options.onWebSocketAdapter,
    features: {
      multiTenancy: options.multiTenancyEnabled ?? true,
      admin: options.adminEnabled ?? true,
      i18n: options.i18nEnabled ?? true,
      billing: options.billingEnabled ?? false,
      realtime: options.realtimeEnabled ?? false,
      rateLimit: options.rateLimitEnabled ?? false,
      apiDocs: options.apiDocsEnabled ?? true,
    },
    config: {
      webOrigin: options.webOrigin ?? 'http://127.0.0.1:3000',
      trustedOrigins: options.trustedOrigins ?? ['http://127.0.0.1:3000'],
      stripeWebhookSecret: options.stripeWebhookSecret ?? 'whsec_local_fake_secret',
      stripeProPriceId: options.stripeProPriceId ?? 'price_pro_monthly',
      turnstileSecretKey: options.turnstileSecretKey,
    },
  };
}
