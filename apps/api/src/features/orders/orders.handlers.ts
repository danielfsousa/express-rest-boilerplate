import { OpenAPIHono } from '@hono/zod-openapi';
import type { Database } from '@starter/db';
import type { JobQueue } from '@starter/jobs';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import type { DomainEventBus } from '#/events.ts';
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
  billing: OrderBillingContext;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}

export function createOrdersRouter({
  db,
  auth,
  billing,
  jobQueue,
  realtimeBroker,
  events,
}: CreateOrdersRouterOptions) {
  const requireStore = createRequireMerchantStoreMiddleware({ db, auth });

  const merchantRouter = new OpenAPIHono<{ Variables: MerchantStoreVariables }>();
  merchantRouter.get('/', requireStore);
  merchantRouter.patch('/:orderId/status', requireStore);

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
        events,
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
        return c.json({ error: result.error }, result.status);
      }

      return c.json(result.order, 201);
    })
    .openapi(getOrderRoute, async (c) => {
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
    })
    .route('/', merchantRoutes);
}
