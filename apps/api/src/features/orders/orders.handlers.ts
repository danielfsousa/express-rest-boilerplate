import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { toHttpStatus } from '#/errors.ts';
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

  const routes = [
    defineApiRoute({
      route: createOrderRoute,
      async handler(c) {
        const { storeSlug } = c.req.valid('param');
        const store = await resolvePublicStore({
          db,
          storeSlug,
        });
        if (!store) {
          return c.json({ error: 'Store not found' }, 404);
        }

        const body = c.req.valid('json');
        const result = await createOrderForStore({
          db,
          store,
          input: body,
          billing,
          jobQueue,
          realtimeBroker,
          events,
        });
        if (!result.ok) {
          return c.json({ error: result.message }, toHttpStatus(result.code));
        }

        return c.json(result.order, 201);
      },
    }),
    defineApiRoute({
      route: getOrderRoute,
      async handler(c) {
        const { storeSlug, orderId } = c.req.valid('param');
        const store = await resolvePublicStore({
          db,
          storeSlug,
        });
        if (!store) {
          return c.json({ error: 'Store not found' }, 404);
        }

        const order = await getOrderForStore({ db, store, orderId });
        if (!order) {
          return c.json({ error: 'Order not found' }, 404);
        }

        return c.json(order, 200);
      },
    }),
    defineApiRoute({
      route: listOrdersRoute,
      middleware: requireReadOrders,
      async handler(c) {
        const items = await listOrdersForStore(db, c.get('store'));
        return c.json({ orders: items }, 200);
      },
    }),
    defineApiRoute({
      route: updateOrderStatusRoute,
      middleware: requireUpdateOrders,
      async handler(c) {
        const { orderId } = c.req.valid('param');
        const { status } = c.req.valid('json');
        const result = await updateOrderStatusForStore({
          db,
          store: c.get('store'),
          orderId,
          nextStatus: status,
          realtimeBroker,
          events,
        });
        if (!result.ok) {
          return c.json({ error: result.message }, toHttpStatus(result.code));
        }

        return c.json(result.order, 200);
      },
    }),
  ] as const;

  return new OpenAPIHono().openapiRoutes(routes);
}
