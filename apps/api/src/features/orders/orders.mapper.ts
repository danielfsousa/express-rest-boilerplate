import type { Order, OrderItem } from '@starter/contracts';
import { orderStatusSchema } from '@starter/contracts';
import type { orderItems, orders } from '@starter/db';
import type { Locale } from '@starter/i18n';

export function toOrderItem(
  row: typeof orderItems.$inferSelect,
  book: { title: string; sku: string },
): OrderItem {
  return {
    id: row.id,
    bookId: row.bookId,
    title: book.title,
    sku: book.sku,
    quantity: row.quantity,
    unitPriceCents: row.unitPriceCents,
  };
}

export function toOrder(
  orderRow: typeof orders.$inferSelect,
  customerRow: { email: string; name: string },
  items: Array<OrderItem>,
): Order {
  return {
    id: orderRow.id,
    storeId: orderRow.storeId,
    customerId: orderRow.customerId,
    customerEmail: customerRow.email,
    customerName: customerRow.name,
    status: orderStatusSchema.parse(orderRow.status),
    totalCents: orderRow.totalCents,
    currency: orderRow.currency,
    stripeCheckoutSessionId: orderRow.stripeCheckoutSessionId,
    items,
    createdAt: orderRow.createdAt.toISOString(),
    updatedAt: orderRow.updatedAt.toISOString(),
  };
}

export function normalizeLocale(value: string | undefined): Locale {
  return value === 'pt-BR' ? 'pt-BR' : 'en';
}
