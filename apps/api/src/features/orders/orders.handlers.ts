import { OpenAPIHono } from '@hono/zod-openapi';
import type { Database } from '@starter/db';
import type { JobQueue } from '@starter/jobs';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import {
  createRequireMerchantStoreMiddleware,
  resolvePublicStore,
} from '#/middleware/store-context.ts';
import type { MerchantStoreVariables } from '#/middleware/store-context.ts';
import type { AuthInstance } from '../auth/auth.service.ts';
import {
  createOrderRoute,
  getOrderRoute,
  listOrdersRoute,
  updateOrderStatusRoute,
} from './orders.routes.ts';
import type { OrderBillingContext } from './orders.service.ts';
import {
  createOrderForStore,
  getOrderForStore,
  listOrdersForStore,
  updateOrderStatusForStore,
} from './orders.service.ts';

export interface CreateOrdersRouterOptions {
  db: Database;
  auth: AuthInstance;
  multiTenancyEnabled: boolean;
  i18nEnabled?: boolean | undefined;
  billing?: OrderBillingContext | undefined;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
}

export function createOrdersRouter({
  db,
  auth,
  multiTenancyEnabled,
  i18nEnabled = true,
  billing,
  jobQueue,
  realtimeBroker,
}: CreateOrdersRouterOptions) {
  const requireStore = createRequireMerchantStoreMiddleware({ db, auth, multiTenancyEnabled });

  const merchantRouter = new OpenAPIHono<{ Variables: MerchantStoreVariables }>();
  merchantRouter.get('/api/v1/stores/:storeSlug/orders', requireStore);
  merchantRouter.patch('/api/v1/stores/:storeSlug/orders/:orderId/status', requireStore);

  const merchantRoutes = merchantRouter
    .openapi(listOrdersRoute, async (c) => {
      const items = await listOrdersForStore(db, c.get('store'));
      return c.json({ orders: items }, 200);
    })
    .openapi(updateOrderStatusRoute, async (c) => {
      const { orderId } = c.req.valid('param');
      const { status } = c.req.valid('json');
      const result = await updateOrderStatusForStore({
        db,
        store: c.get('store'),
        orderId,
        nextStatus: status,
        realtimeBroker,
      });
      if (!result.ok) {
        return c.json({ error: result.error }, result.status);
      }

      return c.json(result.order, 200);
    });

  return new OpenAPIHono()
    .openapi(createOrderRoute, async (c) => {
      const { storeSlug } = c.req.valid('param');
      const store = await resolvePublicStore({
        db,
        storeSlug,
        multiTenancyEnabled,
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
        i18nEnabled,
      });
      if (!result.ok) {
        return c.json({ error: result.error }, result.status);
      }

      return c.json(result.order, 201);
    })
    .openapi(getOrderRoute, async (c) => {
      const { storeSlug, orderId } = c.req.valid('param');
      const store = await resolvePublicStore({
        db,
        storeSlug,
        multiTenancyEnabled,
      });
      if (!store) {
        return c.json({ error: 'Store not found' }, 404);
      }

      const order = await getOrderForStore({ db, store, orderId });
      if (!order) {
        return c.json({ error: 'Order not found' }, 404);
      }

      return c.json(order, 200);
    })
    .route('/', merchantRoutes);
}
