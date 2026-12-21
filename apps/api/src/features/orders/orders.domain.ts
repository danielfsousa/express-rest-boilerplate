import type { OrderStatus } from '@starter/contracts';
import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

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
  if (current.status === 'pending_payment') {
    if (nextStatus === 'paid') {
      return {
        ok: true,
        previousStatus: current.status,
        nextState: settlePendingOrder(current),
        restoreStock: false,
      };
    }
    if (nextStatus === 'cancelled') {
      return {
        ok: true,
        previousStatus: current.status,
        nextState: cancelOrder(current),
        restoreStock: true,
      };
    }
  }

  if (current.status === 'paid') {
    if (nextStatus === 'fulfilled') {
      return {
        ok: true,
        previousStatus: current.status,
        nextState: fulfillPaidOrder(current),
        restoreStock: false,
      };
    }
    if (nextStatus === 'cancelled') {
      return {
        ok: true,
        previousStatus: current.status,
        nextState: cancelOrder(current),
        restoreStock: true,
      };
    }
    if (nextStatus === 'refunded') {
      return {
        ok: true,
        previousStatus: current.status,
        nextState: refundOrder(current),
        restoreStock: false,
      };
    }
  }

  if (current.status === 'fulfilled' && nextStatus === 'refunded') {
    return {
      ok: true,
      previousStatus: current.status,
      nextState: refundOrder(current),
      restoreStock: false,
    };
  }

  return fail('CONFLICT', `Cannot transition order from ${current.status} to ${nextStatus}`);
}

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return transitionOrderState({ status: from }, to).ok;
}

export function shouldRestoreStockOnTransition(from: OrderStatus, to: OrderStatus): boolean {
  const result = transitionOrderState({ status: from }, to);
  return result.ok && result.restoreStock;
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
    return fail('CONFLICT', 'Order must include at least one line item');
  }
  const distinctCurrencies = new Set(lines.map((line) => line.currency));
  if (distinctCurrencies.size > 1) {
    return fail('CONFLICT', 'All items in an order must share the same currency');
  }
  return { ok: true, currency: lines[0].currency };
}
