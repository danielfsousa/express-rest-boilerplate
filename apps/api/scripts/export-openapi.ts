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
import { OPENAPI_DOCUMENT_CONFIG } from '../src/openapi.ts';

const currentDir = import.meta.dirname;
const outputPath = resolve(currentDir, '../../../packages/contracts/openapi.json');

const ROUTE_GROUPS = [
  { prefix: '/health', routes: [healthLiveRoute, healthReadyRoute] },
  {
    prefix: '/api/v1/admin',
    routes: [getAdminOverviewRoute, updateAdminStorePlanRoute, updateAdminUserRoute],
  },
  {
    prefix: '/api/v1/stores',
    routes: [listStoresRoute, createStoreRoute, getStoreRoute, updateStoreRoute],
  },
  {
    prefix: '/api/v1/stores/{storeSlug}/books',
    routes: [
      listBooksRoute,
      createBookRoute,
      getBookRoute,
      updateBookRoute,
      deleteBookRoute,
      uploadBookCoverRoute,
    ],
  },
  {
    prefix: '/api/v1/stores/{storeSlug}/orders',
    routes: [createOrderRoute, listOrdersRoute, getOrderRoute, updateOrderStatusRoute],
  },
  {
    prefix: '/api/v1/stores/{storeSlug}/exports',
    routes: [createBooksExportRoute, listExportsRoute, getExportRoute],
  },
  {
    prefix: '/api/v1/stores/{storeSlug}/billing',
    routes: [getStoreBillingRoute, upgradeStoreBillingRoute],
  },
] as const;

function joinOpenApiPath(prefix: string, routePath: string): string {
  if (routePath === '/') {
    return prefix;
  }
  return `${prefix}${routePath}`;
}

const app = new OpenAPIHono();
for (const group of ROUTE_GROUPS) {
  for (const route of group.routes) {
    app.openAPIRegistry.registerPath({
      ...route,
      path: joinOpenApiPath(group.prefix, route.path),
    });
  }
}

const document = app.getOpenAPI31Document(OPENAPI_DOCUMENT_CONFIG);

writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
process.stdout.write(`Wrote OpenAPI 3.1 spec to ${outputPath}\n`);
