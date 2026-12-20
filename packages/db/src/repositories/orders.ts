import { and, desc, eq, inArray } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { books, customers, orderItems, orders } from '../schema/index.ts';
import { runInStore } from './shared.ts';
import type { StoreRepositoryOptions } from './shared.ts';

export function createOrdersRepository(
  db: DbExecutor,
  storeId: string,
  options?: StoreRepositoryOptions,
) {
  const inStoreContext = options?.inStoreContext ?? false;

  return {
    async upsertCustomer(params: { email: string; name: string; locale: string }) {
      const [customerRow] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .insert(customers)
            .values({
              storeId,
              email: params.email,
              name: params.name,
              locale: params.locale,
            })
            .onConflictDoUpdate({
              target: [customers.storeId, customers.email],
              set: {
                name: params.name,
                locale: params.locale,
              },
            })
            .returning(),
      });
      return customerRow ?? null;
    },

    async create(params: {
      customerId: string;
      status: string;
      totalCents: number;
      currency: string;
    }) {
      const [orderRow] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .insert(orders)
            .values({
              storeId,
              customerId: params.customerId,
              status: params.status,
              totalCents: params.totalCents,
              currency: params.currency,
            })
            .returning(),
      });
      return orderRow ?? null;
    },

    async insertItems(
      items: Array<{
        orderId: string;
        bookId: string;
        quantity: number;
        unitPriceCents: number;
      }>,
    ) {
      if (items.length === 0) {
        return [];
      }
      return await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .insert(orderItems)
            .values(
              items.map((item) => ({
                storeId,
                orderId: item.orderId,
                bookId: item.bookId,
                quantity: item.quantity,
                unitPriceCents: item.unitPriceCents,
              })),
            )
            .returning(),
      });
    },

    async updateCheckoutSession(orderId: string, sessionId: string) {
      const [updated] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .update(orders)
            .set({ stripeCheckoutSessionId: sessionId, updatedAt: new Date() })
            .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
            .returning(),
      });
      return updated ?? null;
    },

    async updateStatus(orderId: string, status: string) {
      const [updated] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .update(orders)
            .set({ status, updatedAt: new Date() })
            .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
            .returning(),
      });
      return updated ?? null;
    },

    async findWithCustomerById(orderId: string) {
      const [row] = await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select({
              order: orders,
              customerEmail: customers.email,
              customerName: customers.name,
              customerLocale: customers.locale,
            })
            .from(orders)
            .innerJoin(customers, eq(orders.customerId, customers.id))
            .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId)))
            .limit(1),
      });
      return row ?? null;
    },

    async listWithCustomer() {
      return await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select({
              order: orders,
              customerEmail: customers.email,
              customerName: customers.name,
            })
            .from(orders)
            .innerJoin(customers, eq(orders.customerId, customers.id))
            .where(eq(orders.storeId, storeId))
            .orderBy(desc(orders.createdAt)),
      });
    },

    async listItemsWithBooks(orderId: string) {
      return await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select({
              item: orderItems,
              title: books.title,
              sku: books.sku,
            })
            .from(orderItems)
            .innerJoin(books, eq(orderItems.bookId, books.id))
            .where(and(eq(orderItems.orderId, orderId), eq(orderItems.storeId, storeId))),
      });
    },

    async listItemsWithBooksForOrders(orderIds: Array<string>) {
      if (orderIds.length === 0) {
        return [];
      }
      return await runInStore({
        db,
        storeId,
        inStoreContext,
        fn: async (tx) =>
          tx
            .select({
              item: orderItems,
              title: books.title,
              sku: books.sku,
            })
            .from(orderItems)
            .innerJoin(books, eq(orderItems.bookId, books.id))
            .where(and(inArray(orderItems.orderId, orderIds), eq(orderItems.storeId, storeId))),
      });
    },
  };
}
