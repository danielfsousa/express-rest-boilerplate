import { createErrorResponseSchema } from '@starter/contracts';
import type { ErrorResponse, OrderStatus } from '@starter/contracts';
import { fail, toErrorResponse } from '#/errors.ts';
import type { DomainFailure, DomainResult } from '#/errors.ts';

export interface OrderEventMap {
  'order.placed': {
    storeId: string;
    orderId: string;
    status?: OrderStatus | undefined;
    totalCents: number;
    currency: string;
  };
  'order.status_changed': {
    storeId: string;
    orderId: string;
    previousStatus: string;
    nextStatus: string;
  };
}

export const orderNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found', 'order_not_found'],
});

export const createOrderNotFoundErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['store_not_found', 'book_not_found'],
});

export const createOrderConflictErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: [
    'insufficient_stock',
    'order_empty',
    'order_currency_mismatch',
    'customer_record_failed',
    'order_creation_failed',
  ],
});

export const orderTransitionConflictErrorSchema = createErrorResponseSchema({
  type: 'invalid_request_error',
  codes: ['order_transition_invalid', 'order_modified_concurrently'],
});

export function orderNotFoundFailure(orderId: string): DomainFailure<'NOT_FOUND'> {
  const message = `Order "${orderId}" not found`;
  return fail('NOT_FOUND', message, {
    errorCode: 'order_not_found',
    details: [{ field: 'orderId', code: 'order_not_found', message }],
  });
}

export function orderNotFoundError(orderId: string): ErrorResponse {
  return toErrorResponse(orderNotFoundFailure(orderId));
}

export function orderTransitionInvalidFailure(
  from: OrderStatus,
  to: OrderStatus,
): DomainFailure<'CONFLICT'> {
  const message = `Cannot transition order from ${from} to ${to}`;
  return fail('CONFLICT', message, {
    errorCode: 'order_transition_invalid',
    details: [{ field: 'status', code: 'order_transition_invalid', message }],
  });
}

export function orderModifiedConcurrentlyFailure(): DomainFailure<'CONFLICT'> {
  return fail('CONFLICT', 'Order status was modified concurrently; please retry', {
    errorCode: 'order_modified_concurrently',
  });
}

export function insufficientStockFailure(bookTitle: string): DomainFailure<'CONFLICT'> {
  const message = `Insufficient stock for "${bookTitle}"`;
  return fail('CONFLICT', message, {
    errorCode: 'insufficient_stock',
    details: [{ field: 'items', code: 'insufficient_stock', message }],
  });
}

export function customerRecordFailedFailure(): DomainFailure<'CONFLICT'> {
  return fail('CONFLICT', 'Unable to record customer', { errorCode: 'customer_record_failed' });
}

export function orderCreationFailedFailure(): DomainFailure<'CONFLICT'> {
  return fail('CONFLICT', 'Unable to create order', { errorCode: 'order_creation_failed' });
}

declare const NON_NEGATIVE_CENTS_BRAND: unique symbol;
declare const POSITIVE_QUANTITY_BRAND: unique symbol;

export type NonNegativeCents = number & { readonly [NON_NEGATIVE_CENTS_BRAND]: true };
export type PositiveQuantity = number & { readonly [POSITIVE_QUANTITY_BRAND]: true };
export type NonEmptyReadonlyArray<T> = readonly [T, ...Array<T>];

export interface PendingPaymentOrderState {
  readonly status: 'pending_payment';
}

export interface PaidOrderState {
  readonly status: 'paid';
}

export interface FulfilledOrderState {
  readonly status: 'fulfilled';
}

export interface CancelledOrderState {
  readonly status: 'cancelled';
}

export interface RefundedOrderState {
  readonly status: 'refunded';
}

export type OrderState =
  | PendingPaymentOrderState
  | PaidOrderState
  | FulfilledOrderState
  | CancelledOrderState
  | RefundedOrderState;

export type CancellableOrderState = PendingPaymentOrderState | PaidOrderState;
export type RefundableOrderState = PaidOrderState | FulfilledOrderState;

export interface OrderTransitionOutcome {
  readonly previousStatus: OrderStatus;
  readonly nextState: OrderState;
  readonly restoreStock: boolean;
}

export function isNonNegativeCents(value: number): value is NonNegativeCents {
  return Number.isInteger(value) && value >= 0;
}

export function isPositiveQuantity(value: number): value is PositiveQuantity {
  return Number.isInteger(value) && value >= 1;
}

export function toNonNegativeCents(
  value: number,
): DomainResult<{ value: NonNegativeCents }, 'VALIDATION_ERROR'> {
  if (!isNonNegativeCents(value)) {
    return fail('VALIDATION_ERROR', 'Amount in cents must be a non-negative integer');
  }
  return { ok: true, value };
}

export function toPositiveQuantity(
  value: number,
): DomainResult<{ value: PositiveQuantity }, 'VALIDATION_ERROR'> {
  if (!isPositiveQuantity(value)) {
    return fail('VALIDATION_ERROR', 'Quantity must be a positive integer');
  }
  return { ok: true, value };
}

export function isNonEmptyArray<T>(items: ReadonlyArray<T>): items is NonEmptyReadonlyArray<T> {
  return items.length > 0;
}

export function settlePendingOrder(_state: PendingPaymentOrderState): PaidOrderState {
  return { status: 'paid' };
}

export function fulfillPaidOrder(_state: PaidOrderState): FulfilledOrderState {
  return { status: 'fulfilled' };
}

export function cancelOrder(_state: CancellableOrderState): CancelledOrderState {
  return { status: 'cancelled' };
}

export function refundOrder(_state: RefundableOrderState): RefundedOrderState {
  return { status: 'refunded' };
}

export function transitionOrderState(
  current: OrderState,
  nextStatus: OrderStatus,
): DomainResult<OrderTransitionOutcome, 'CONFLICT'> {
  const rule = ORDER_TRANSITIONS[current.status][nextStatus];
  if (!rule) {
    return orderTransitionInvalidFailure(current.status, nextStatus);
  }
  return {
    ok: true,
    previousStatus: current.status,
    nextState: { status: nextStatus },
    restoreStock: rule.restoreStock,
  };
}

export function getAllowedNextOrderStatuses(status: OrderStatus): Array<OrderStatus> {
  return ALL_ORDER_STATUSES.filter((next) => ORDER_TRANSITIONS[status][next] !== undefined);
}

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from][to] !== undefined;
}

export function shouldRestoreStockOnTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from][to]?.restoreStock ?? false;
}

export function calculateOrderTotalCents(
  items: ReadonlyArray<{ quantity: number; unitPriceCents: number }>,
): number {
  return items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
}

export function validateSingleCurrency(
  lines: ReadonlyArray<{ currency: string }>,
): DomainResult<{ currency: string }, 'CONFLICT'> {
  if (!isNonEmptyArray(lines)) {
    return fail('CONFLICT', 'Order must include at least one line item', {
      errorCode: 'order_empty',
    });
  }
  const distinctCurrencies = new Set(lines.map((line) => line.currency));
  if (distinctCurrencies.size > 1) {
    return fail('CONFLICT', 'All items in an order must share the same currency', {
      errorCode: 'order_currency_mismatch',
    });
  }
  return { ok: true, currency: lines[0].currency };
}

interface OrderTransitionRule {
  readonly restoreStock: boolean;
}

const ALL_ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  'pending_payment',
  'paid',
  'fulfilled',
  'cancelled',
  'refunded',
];

const ORDER_TRANSITIONS: Record<OrderStatus, Partial<Record<OrderStatus, OrderTransitionRule>>> = {
  pending_payment: {
    paid: { restoreStock: false },
    cancelled: { restoreStock: true },
  },
  paid: {
    fulfilled: { restoreStock: false },
    cancelled: { restoreStock: true },
    refunded: { restoreStock: false },
  },
  fulfilled: {
    refunded: { restoreStock: false },
  },
  cancelled: {},
  refunded: {},
};
