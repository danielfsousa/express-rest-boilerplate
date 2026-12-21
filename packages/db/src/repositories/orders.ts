import { and, desc, eq, inArray } from 'drizzle-orm';
import type { DbExecutor } from '../client.ts';
import { books, customers, orderItems, orders } from '../schema/index.ts';
import { StoreScopedRepository } from './shared.ts';
import type { StoreRepositoryOptions } from './shared.ts';

export class OrdersRepository extends StoreScopedRepository {
  async upsertCustomer(params: { email: string; name: string; locale: string }) {
    const [customerRow] = await this.run((tx) =>
      tx
        .insert(customers)
        .values({
          storeId: this.storeId,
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
    );
    return customerRow;
  }

  async create(params: {
    customerId: string;
    status: string;
    totalCents: number;
    currency: string;
  }) {
    const [orderRow] = await this.run((tx) =>
      tx
        .insert(orders)
        .values({
          storeId: this.storeId,
          customerId: params.customerId,
          status: params.status,
          totalCents: params.totalCents,
          currency: params.currency,
        })
        .returning(),
    );
    return orderRow;
  }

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
    return await this.run((tx) =>
      tx
        .insert(orderItems)
        .values(
          items.map((item) => ({
            storeId: this.storeId,
            orderId: item.orderId,
            bookId: item.bookId,
            quantity: item.quantity,
            unitPriceCents: item.unitPriceCents,
          })),
        )
        .returning(),
    );
  }

  async updateCheckoutSession(orderId: string, sessionId: string) {
    const [updated] = await this.run((tx) =>
      tx
        .update(orders)
        .set({ stripeCheckoutSessionId: sessionId, updatedAt: new Date() })
        .where(and(eq(orders.id, orderId), eq(orders.storeId, this.storeId)))
        .returning(),
    );
    return updated;
  }

  async updateStatus(orderId: string, expectedStatus: string, status: string) {
    const [updated] = await this.run((tx) =>
      tx
        .update(orders)
        .set({ status, updatedAt: new Date() })
        .where(
          and(
            eq(orders.id, orderId),
            eq(orders.storeId, this.storeId),
            eq(orders.status, expectedStatus),
          ),
        )
        .returning(),
    );
    return updated;
  }

  async findWithCustomerById(orderId: string) {
    const [row] = await this.run((tx) =>
      tx
        .select({
          order: orders,
          customerEmail: customers.email,
          customerName: customers.name,
          customerLocale: customers.locale,
        })
        .from(orders)
        .innerJoin(customers, eq(orders.customerId, customers.id))
        .where(and(eq(orders.id, orderId), eq(orders.storeId, this.storeId)))
        .limit(1),
    );
    return row;
  }

  async listWithCustomer() {
    return await this.run((tx) =>
      tx
        .select({
          order: orders,
          customerEmail: customers.email,
          customerName: customers.name,
        })
        .from(orders)
        .innerJoin(customers, eq(orders.customerId, customers.id))
        .where(eq(orders.storeId, this.storeId))
        .orderBy(desc(orders.createdAt)),
    );
  }

  async listItemsWithBooks(orderId: string) {
    return await this.run((tx) =>
      tx
        .select({
          item: orderItems,
          title: books.title,
          sku: books.sku,
        })
        .from(orderItems)
        .innerJoin(books, eq(orderItems.bookId, books.id))
        .where(and(eq(orderItems.orderId, orderId), eq(orderItems.storeId, this.storeId))),
    );
  }

  async listItemsWithBooksForOrders(orderIds: Array<string>) {
    if (orderIds.length === 0) {
      return [];
    }
    return await this.run((tx) =>
      tx
        .select({
          item: orderItems,
          title: books.title,
          sku: books.sku,
        })
        .from(orderItems)
        .innerJoin(books, eq(orderItems.bookId, books.id))
        .where(and(inArray(orderItems.orderId, orderIds), eq(orderItems.storeId, this.storeId))),
    );
  }
}

export function createOrdersRepository(
  db: DbExecutor,
  storeId: string,
  options?: StoreRepositoryOptions,
): OrdersRepository {
  return new OrdersRepository(db, storeId, options);
}
