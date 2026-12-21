import { OpenAPIHono, defineOpenAPIRoute } from '@hono/zod-openapi';
import type { AppContainer } from '#/container.ts';
import { toHttpStatus } from '#/errors.ts';
import {
  createRequireMerchantStoreMiddleware,
  resolvePublicStore,
} from '#/middleware/store-context.ts';
import type { MerchantStoreVariables } from '#/middleware/store-context.ts';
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

type MerchantEnv = { Variables: MerchantStoreVariables };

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
  const merchantRouter = new OpenAPIHono<MerchantEnv>();
  merchantRouter.get(
    '/',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { order: ['read'] } }),
  );
  merchantRouter.patch(
    '/:orderId/status',
    createRequireMerchantStoreMiddleware({ db, auth, permissions: { order: ['update'] } }),
  );

  const merchantRoutes = [
    defineOpenAPIRoute<typeof listOrdersRoute, MerchantEnv, true>({
      route: listOrdersRoute,
      handler: async (c) => {
        const items = await listOrdersForStore(db, c.get('store'));
        return c.json({ orders: items }, 200);
      },
      addRoute: true,
    }),
    defineOpenAPIRoute<typeof updateOrderStatusRoute, MerchantEnv, true>({
      route: updateOrderStatusRoute,
      handler: async (c) => {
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
      addRoute: true,
    }),
  ] as const;

  const publicRoutes = [
    defineOpenAPIRoute({
      route: createOrderRoute,
      handler: async (c) => {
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
      addRoute: true,
    }),
    defineOpenAPIRoute({
      route: getOrderRoute,
      handler: async (c) => {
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
      addRoute: true,
    }),
  ] as const;

  return new OpenAPIHono()
    .openapiRoutes(publicRoutes)
    .route('/', merchantRouter.openapiRoutes(merchantRoutes));
}
