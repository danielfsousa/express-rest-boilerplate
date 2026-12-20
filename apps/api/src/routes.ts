import type { OpenAPIHono } from '@hono/zod-openapi';
import { hasDomainServices } from './container.ts';
import type { AppContainer } from './container.ts';
import { createAdminRouter } from './features/admin/admin.handlers.ts';
import {
  createBillingRouter,
  createBillingWebhookRouter,
} from './features/billing/billing.handlers.ts';
import { createBooksRouter } from './features/books/books.handlers.ts';
import { createExportsRouter } from './features/exports/exports.handlers.ts';
import { createHealthRouter } from './features/health/health.handlers.ts';
import { createOrdersRouter } from './features/orders/orders.handlers.ts';
import { createStoresRouter } from './features/stores/stores.handlers.ts';

/**
 * Declarative HTTP route table for the API (single source of truth for both
 * runtime mounting and OpenAPI 3.1 document export).
 */
export function registerRoutes(app: OpenAPIHono, container: AppContainer): void {
  // Health probes
  app.route('/health', createHealthRouter(container.dbHealth));

  // Authentication (Better Auth)
  if (container.auth) {
    const { auth } = container;
    app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw));
  }

  if (!hasDomainServices(container)) {
    return;
  }

  // Platform admin
  app.route('/api/v1/admin', createAdminRouter(container));

  // Tenant stores & domain resources
  app.route('/api/v1/stores', createStoresRouter(container));
  app.route('/api/v1/stores/:storeSlug/books', createBooksRouter(container));
  app.route('/api/v1/stores/:storeSlug/orders', createOrdersRouter(container));
  app.route('/api/v1/stores/:storeSlug/exports', createExportsRouter(container));
  app.route('/api/v1/stores/:storeSlug/billing', createBillingRouter(container));

  // Payment webhooks
  app.route('/api/v1/webhooks', createBillingWebhookRouter(container));
}
