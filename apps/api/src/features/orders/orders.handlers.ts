import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { formatErrorResponse, toHttpStatus } from '#/errors.ts';
import {
  createRequireMerchantStoreMiddleware,
  resolvePublicStore,
} from '#/middleware/store-context.ts';
import { defineApiRoute } from '#/openapi.ts';
import {
  createOrderRoute,
  getOrderRoute,
  listOrdersRoute,
  updateOrderStatusRoute,
} from './orders.routes.ts';
import {
  createOrderForStore,
  getOrderForStore,
  listOrdersForStore,
  updateOrderStatusForStore,
} from './orders.service.ts';

export function createOrdersRouter({
  db,
  auth,
  paymentGateway,
  config,
  jobQueue,
  realtimeBroker,
  events,
}: AppContainer) {
  const billing = { paymentGateway, webOrigin: config.webOrigin };
  const requireReadOrders = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { order: ['read'] },
  });
  const requireUpdateOrders = createRequireMerchantStoreMiddleware({
    db,
    auth,
    permissions: { order: ['update'] },
  });

  return new OpenAPIHono().openapiRoutes([
    defineApiRoute({
      route: createOrderRoute,
      async handler(c, { param, json }) {
        const store = await resolvePublicStore({
          db,
          storeSlug: param.storeSlug,
        });
        if (!store) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Store not found' }),
            404,
          );
        }

        const result = await createOrderForStore({
          db,
          store,
          input: json,
          billing,
          jobQueue,
          realtimeBroker,
          events,
        });
        if (!result.ok) {
          return c.json(
            formatErrorResponse({ code: result.code, message: result.message }),
            toHttpStatus(result.code),
          );
        }

        c.status(201);
        return result.order;
      },
    }),
    defineApiRoute({
      route: getOrderRoute,
      async handler(c, { param }) {
        const store = await resolvePublicStore({
          db,
          storeSlug: param.storeSlug,
        });
        if (!store) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Store not found' }),
            404,
          );
        }

        const order = await getOrderForStore({ db, store, orderId: param.orderId });
        if (!order) {
          return c.json(
            formatErrorResponse({ code: 'NOT_FOUND', message: 'Order not found' }),
            404,
          );
        }

        return order;
      },
    }),
    defineApiRoute({
      route: listOrdersRoute,
      middleware: requireReadOrders,
      async handler(c) {
        const items = await listOrdersForStore(db, c.get('store'));
        return { orders: items };
      },
    }),
    defineApiRoute({
      route: updateOrderStatusRoute,
      middleware: requireUpdateOrders,
      async handler(c, { param, json }) {
        const result = await updateOrderStatusForStore({
          db,
          store: c.get('store'),
          orderId: param.orderId,
          nextStatus: json.status,
          realtimeBroker,
          events,
        });
        if (!result.ok) {
          return c.json(
            formatErrorResponse({ code: result.code, message: result.message }),
            toHttpStatus(result.code),
          );
        }

        return result.order;
      },
    }),
  ]);
}
