import type { CreateOrderInput, Order, OrderItem, OrderStatus } from '@starter/contracts';
import { orderStatusSchema } from '@starter/contracts';
import { createOrdersRepository, createStoresRepository, withStoreTransaction } from '@starter/db';
import type { Database } from '@starter/db';
import { JOB_NAMES } from '@starter/jobs';
import type { JobQueue } from '@starter/jobs';
import type { RealtimeBroker } from '@starter/runtime/realtime';
import { fail, failureToError, isDomainError } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';
import type { DomainEventBus } from '#/events.ts';
import type { ResolvedStoreContext } from '#/middleware/store-context.ts';
import { bookNotFoundFailure } from '../books/books.domain.ts';
import type { PaymentGateway } from '../billing/billing.gateway.ts';
import {
  publishOrderCreatedEvent,
  publishOrderStatusChangedEvent,
} from '../realtime/realtime.handlers.ts';
import {
  calculateOrderTotalCents,
  customerRecordFailedFailure,
  insufficientStockFailure,
  orderCreationFailedFailure,
  orderModifiedConcurrentlyFailure,
  orderNotFoundFailure,
  transitionOrderState,
  validateSingleCurrency,
} from './orders.domain.ts';
import { normalizeLocale, toOrder, toOrderItem } from './orders.mapper.ts';

export type CreateOrderResult = DomainResult<{ order: Order }, 'NOT_FOUND' | 'CONFLICT'>;

export interface OrderBillingContext {
  paymentGateway: PaymentGateway;
  webOrigin: string;
}

export interface CreateOrderParams {
  db: Database;
  store: ResolvedStoreContext;
  input: CreateOrderInput;
  billing: OrderBillingContext;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}

export interface SettlePaidOrderParams {
  db: Database;
  storeId: string;
  orderId: string;
  jobQueue?: JobQueue | undefined;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}

export interface GetOrderParams {
  db: Database;
  store: ResolvedStoreContext;
  orderId: string;
}

export type UpdateOrderStatusResult = DomainResult<{ order: Order }, 'NOT_FOUND' | 'CONFLICT'>;

export interface UpdateOrderStatusParams {
  db: Database;
  store: ResolvedStoreContext;
  orderId: string;
  nextStatus: OrderStatus;
  realtimeBroker?: RealtimeBroker | undefined;
  events?: DomainEventBus | undefined;
}

interface ResolvedOrderLine {
  bookId: string;
  title: string;
  sku: string;
  currency: string;
  quantity: number;
  unitPriceCents: number;
  newStock: number;
}

export async function createOrderForStore({
  db,
  store,
  input,
  billing,
  jobQueue,
  realtimeBroker,
  events,
}: CreateOrderParams): Promise<CreateOrderResult> {
  const sortedItems = aggregateOrderItems(input.items);

  let created: { order: Order; resolvedLines: Array<ResolvedOrderLine> };
  try {
    created = await reserveStockAndInsertOrder({ db, store, input, sortedItems });
  } catch (error: unknown) {
    if (isDomainError(error) && (error.code === 'NOT_FOUND' || error.code === 'CONFLICT')) {
      return fail(error.code, error.message, {
        errorCode: error.errorCode,
        details: error.details,
      });
    }
    throw error;
  }

  const session = await billing.paymentGateway.createOrderCheckoutSession({
    storeSlug: store.slug,
    order: created.order,
    webOrigin: billing.webOrigin,
  });
  const ordersRepo = createOrdersRepository(db, store.id);
  await ordersRepo.updateCheckoutSession(created.order.id, session.sessionId);
  created.order.stripeCheckoutSessionId = session.sessionId;
  created.order.checkoutUrl = session.url;

  await notifyLowStockLines({
    db,
    store,
    resolvedLines: created.resolvedLines,
    customerLocale: input.customerLocale,
    jobQueue,
    events,
  });

  if (events) {
    await events.emit('order.placed', {
      storeId: created.order.storeId,
      orderId: created.order.id,
      status: created.order.status,
      totalCents: created.order.totalCents,
      currency: created.order.currency,
    });
  } else {
    await publishOrderCreatedEvent({ broker: realtimeBroker, order: created.order });
  }

  return { ok: true, order: created.order };
}

export async function settlePaidOrder({
  db,
  storeId,
  orderId,
  jobQueue,
  realtimeBroker,
  events,
}: SettlePaidOrderParams): Promise<boolean> {
  const settled = await withStoreTransaction(db, storeId, async (repos) => {
    const existing = await repos.orders.findWithCustomerById(orderId);
    if (!existing) {
      return null;
    }

    const previousStatus = orderStatusSchema.parse(existing.order.status);
    const transition = transitionOrderState({ status: previousStatus }, 'paid');
    if (!transition.ok) {
      return null;
    }

    const updated = await repos.orders.updateStatus(
      orderId,
      previousStatus,
      transition.nextState.status,
    );
    if (!updated) {
      return null;
    }
    const [itemRows, storeRow] = await Promise.all([
      repos.orders.listItemsWithBooks(orderId),
      repos.stores.findById(storeId),
    ]);

    return {
      previousStatus,
      orderRow: existing.order,
      customerEmail: existing.customerEmail,
      customerName: existing.customerName,
      customerLocale: existing.customerLocale,
      storeName: storeRow?.name ?? storeId,
      items: itemRows.map((entry) => ({
        title: entry.title,
        quantity: entry.item.quantity,
        unitPriceCents: entry.item.unitPriceCents,
      })),
    };
  });

  if (!settled) {
    return false;
  }

  if (jobQueue) {
    await jobQueue.enqueue({
      name: JOB_NAMES.ORDER_RECEIPT,
      payload: {
        storeId,
        storeName: settled.storeName,
        orderId: settled.orderRow.id,
        customerEmail: settled.customerEmail,
        customerName: settled.customerName,
        locale: normalizeLocale(settled.customerLocale),
        totalCents: settled.orderRow.totalCents,
        currency: settled.orderRow.currency,
        items: settled.items,
      },
    });
  }

  if (events) {
    await events.emit('order.status_changed', {
      storeId,
      orderId,
      previousStatus: settled.previousStatus,
      nextStatus: 'paid',
    });
  } else {
    await publishOrderStatusChangedEvent({
      broker: realtimeBroker,
      storeId,
      orderId,
      status: 'paid',
    });
  }

  return true;
}

export async function listOrdersForStore(
  db: Database,
  store: ResolvedStoreContext,
): Promise<Array<Order>> {
  return await withStoreTransaction(db, store.id, async (repos) => {
    const orderRows = await repos.orders.listWithCustomer();
    if (orderRows.length === 0) {
      return [];
    }

    const allItemRows = await repos.orders.listItemsWithBooksForOrders(
      orderRows.map((row) => row.order.id),
    );
    const itemsByOrderId = new Map<string, Array<OrderItem>>();
    for (const entry of allItemRows) {
      const list = itemsByOrderId.get(entry.item.orderId) ?? [];
      list.push(toOrderItem(entry.item, { title: entry.title, sku: entry.sku }));
      itemsByOrderId.set(entry.item.orderId, list);
    }

    return orderRows.map((row) =>
      toOrder(
        row.order,
        { email: row.customerEmail, name: row.customerName },
        itemsByOrderId.get(row.order.id) ?? [],
      ),
    );
  });
}

export async function getOrderForStore({
  db,
  store,
  orderId,
}: GetOrderParams): Promise<Order | null> {
  return await withStoreTransaction(db, store.id, async (repos) => {
    const row = await repos.orders.findWithCustomerById(orderId);
    if (!row) {
      return null;
    }

    const itemRows = await repos.orders.listItemsWithBooks(row.order.id);
    return toOrder(
      row.order,
      { email: row.customerEmail, name: row.customerName },
      itemRows.map((entry) => toOrderItem(entry.item, { title: entry.title, sku: entry.sku })),
    );
  });
}

export async function updateOrderStatusForStore({
  db,
  store,
  orderId,
  nextStatus,
  realtimeBroker,
  events,
}: UpdateOrderStatusParams): Promise<UpdateOrderStatusResult> {
  const result = await withStoreTransaction(db, store.id, async (repos) => {
    const existing = await repos.orders.findWithCustomerById(orderId);
    if (!existing) {
      return orderNotFoundFailure(orderId);
    }

    const prevStatus = orderStatusSchema.parse(existing.order.status);
    const transition = transitionOrderState({ status: prevStatus }, nextStatus);
    if (!transition.ok) {
      return transition;
    }

    const updated = await repos.orders.updateStatus(
      orderId,
      prevStatus,
      transition.nextState.status,
    );
    if (!updated) {
      return orderModifiedConcurrentlyFailure();
    }
    const itemRows = await repos.orders.listItemsWithBooks(orderId);

    if (transition.restoreStock) {
      for (const entry of itemRows) {
        await repos.books.incrementStock(entry.item.bookId, entry.item.quantity);
      }
    }

    return {
      ok: true as const,
      prevStatus,
      order: toOrder(
        updated,
        { email: existing.customerEmail, name: existing.customerName },
        itemRows.map((entry) => toOrderItem(entry.item, { title: entry.title, sku: entry.sku })),
      ),
    };
  });

  if (!result.ok) {
    return result;
  }

  if (events) {
    await events.emit('order.status_changed', {
      storeId: store.id,
      orderId,
      previousStatus: result.prevStatus,
      nextStatus: result.order.status,
    });
  } else {
    await publishOrderStatusChangedEvent({
      broker: realtimeBroker,
      storeId: store.id,
      orderId,
      status: result.order.status,
    });
  }

  return { ok: true, order: result.order };
}

function aggregateOrderItems(items: CreateOrderInput['items']): Array<[string, number]> {
  const aggregated = new Map<string, number>();
  for (const item of items) {
    aggregated.set(item.bookId, (aggregated.get(item.bookId) ?? 0) + item.quantity);
  }
  return [...aggregated.entries()].toSorted(([a], [b]) => a.localeCompare(b));
}

async function reserveStockAndInsertOrder(params: {
  db: Database;
  store: ResolvedStoreContext;
  input: CreateOrderInput;
  sortedItems: Array<[string, number]>;
}): Promise<{ order: Order; resolvedLines: Array<ResolvedOrderLine> }> {
  return await withStoreTransaction(params.db, params.store.id, async (repos) => {
    const resolvedLines: Array<ResolvedOrderLine> = [];

    for (const [bookId, quantity] of params.sortedItems) {
      const decremented = await repos.books.decrementPublishedStock(bookId, quantity);
      if (!decremented) {
        const existing = await repos.books.findById(bookId);
        if (!existing || !existing.published) {
          throw failureToError(bookNotFoundFailure(bookId));
        }
        throw failureToError(insufficientStockFailure(existing.title));
      }

      resolvedLines.push({
        bookId: decremented.id,
        title: decremented.title,
        sku: decremented.sku,
        currency: decremented.currency,
        quantity,
        unitPriceCents: decremented.priceCents,
        newStock: decremented.stock,
      });
    }

    const customerRow = await repos.orders.upsertCustomer({
      email: params.input.customerEmail,
      name: params.input.customerName,
      locale: params.input.customerLocale,
    });
    if (!customerRow) {
      throw failureToError(customerRecordFailedFailure());
    }

    const currencyCheck = validateSingleCurrency(resolvedLines);
    if (!currencyCheck.ok) {
      throw failureToError(currencyCheck);
    }

    const orderRow = await repos.orders.create({
      customerId: customerRow.id,
      status: 'pending_payment',
      totalCents: calculateOrderTotalCents(resolvedLines),
      currency: currencyCheck.currency,
    });
    if (!orderRow) {
      throw failureToError(orderCreationFailedFailure());
    }

    const insertedItemRows = await repos.orders.insertItems(
      resolvedLines.map((line) => ({
        orderId: orderRow.id,
        bookId: line.bookId,
        quantity: line.quantity,
        unitPriceCents: line.unitPriceCents,
      })),
    );
    const lineMetaByBookId = new Map(
      resolvedLines.map((line) => [line.bookId, { title: line.title, sku: line.sku }]),
    );
    const insertedItems = insertedItemRows.map((row) =>
      toOrderItem(row, lineMetaByBookId.get(row.bookId) ?? { title: '', sku: '' }),
    );

    return {
      order: toOrder(orderRow, customerRow, insertedItems),
      resolvedLines,
    };
  });
}

async function notifyLowStockLines(params: {
  db: Database;
  store: ResolvedStoreContext;
  resolvedLines: Array<ResolvedOrderLine>;
  customerLocale: string | undefined;
  jobQueue?: JobQueue | undefined;
  events?: DomainEventBus | undefined;
}): Promise<void> {
  const lowStockLines = params.resolvedLines.filter(
    (line) => line.newStock <= params.store.lowStockThreshold,
  );
  if (lowStockLines.length === 0) {
    return;
  }

  if (params.events) {
    for (const line of lowStockLines) {
      await params.events.emit('book.low_stock', {
        storeId: params.store.id,
        bookId: line.bookId,
        sku: line.sku,
        stock: line.newStock,
      });
    }
  }

  if (!params.jobQueue) {
    return;
  }

  const locale = normalizeLocale(params.customerLocale);
  const owners = await createStoresRepository(params.db).listOwnerEmails(params.store.id);
  const jobsToEnqueue: Array<Promise<string | null>> = [];

  for (const line of lowStockLines) {
    for (const owner of owners) {
      jobsToEnqueue.push(
        params.jobQueue.enqueue({
          name: JOB_NAMES.LOW_STOCK_ALERT,
          payload: {
            storeId: params.store.id,
            storeName: params.store.name,
            ownerEmail: owner.email,
            bookId: line.bookId,
            bookTitle: line.title,
            sku: line.sku,
            stock: line.newStock,
            threshold: params.store.lowStockThreshold,
            locale,
          },
        }),
      );
    }
  }

  await Promise.all(jobsToEnqueue);
}
