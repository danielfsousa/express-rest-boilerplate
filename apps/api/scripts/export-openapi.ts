import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { OpenAPIHono } from '@hono/zod-openapi';
import {
  getAdminOverviewRoute,
  updateAdminStorePlanRoute,
  updateAdminUserRoute,
} from '../src/features/admin/admin.routes.ts';
import {
  getStoreBillingRoute,
  upgradeStoreBillingRoute,
} from '../src/features/billing/billing.routes.ts';
import {
  createBookRoute,
  deleteBookRoute,
  getBookRoute,
  listBooksRoute,
  updateBookRoute,
  uploadBookCoverRoute,
} from '../src/features/books/books.routes.ts';
import {
  createBooksExportRoute,
  getExportRoute,
  listExportsRoute,
} from '../src/features/exports/exports.routes.ts';
import { healthLiveRoute, healthReadyRoute } from '../src/features/health/health.routes.ts';
import {
  createOrderRoute,
  getOrderRoute,
  listOrdersRoute,
  updateOrderStatusRoute,
} from '../src/features/orders/orders.routes.ts';
import {
  createStoreRoute,
  getStoreRoute,
  listStoresRoute,
  updateStoreRoute,
} from '../src/features/stores/stores.routes.ts';

const currentDir = import.meta.dirname;
const outputPath = resolve(currentDir, '../openapi.json');

const routes = [
  healthLiveRoute,
  healthReadyRoute,
  getAdminOverviewRoute,
  updateAdminStorePlanRoute,
  updateAdminUserRoute,
  listStoresRoute,
  createStoreRoute,
  getStoreRoute,
  updateStoreRoute,
  listBooksRoute,
  createBookRoute,
  getBookRoute,
  updateBookRoute,
  deleteBookRoute,
  uploadBookCoverRoute,
  createOrderRoute,
  listOrdersRoute,
  getOrderRoute,
  updateOrderStatusRoute,
  createBooksExportRoute,
  listExportsRoute,
  getExportRoute,
  getStoreBillingRoute,
  upgradeStoreBillingRoute,
];

const app = new OpenAPIHono();
for (const route of routes) {
  app.openAPIRegistry.registerPath(route);
}

const document = app.getOpenAPI31Document({
  openapi: '3.1.0',
  info: {
    title: 'ts-blueprint API',
    version: '2.0.0',
  },
});

writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
process.stdout.write(`Wrote OpenAPI 3.1 spec to ${outputPath}\n`);
