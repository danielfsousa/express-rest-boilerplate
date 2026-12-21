import { describe, expect, test } from 'vite-plus/test';
import {
  calculateOrderTotalCents,
  canTransitionOrderStatus,
  cancelOrder,
  fulfillPaidOrder,
  getAllowedNextOrderStatuses,
  isNonEmptyArray,
  refundOrder,
  settlePendingOrder,
  shouldRestoreStockOnTransition,
  toNonNegativeCents,
  toPositiveQuantity,
  transitionOrderState,
  validateSingleCurrency,
} from './orders.domain.ts';

describe('orders.domain', () => {
  test('branded value constructors enforce non-negative cents, positive quantity, and non-empty arrays', () => {
    expect(toNonNegativeCents(0)).toEqual({ ok: true, value: 0 });
    expect(toNonNegativeCents(2499)).toEqual({ ok: true, value: 2499 });
    expect(toNonNegativeCents(-1)).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' });
    expect(toNonNegativeCents(12.5)).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' });

    expect(toPositiveQuantity(1)).toEqual({ ok: true, value: 1 });
    expect(toPositiveQuantity(0)).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' });
    expect(toPositiveQuantity(-2)).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' });

    expect(isNonEmptyArray([])).toBe(false);
    expect(isNonEmptyArray([{ id: '1' }])).toBe(true);
  });

  test('calculateOrderTotalCents sums quantity * unitPriceCents', () => {
    expect(
      calculateOrderTotalCents([
        { quantity: 2, unitPriceCents: 1500 },
        { quantity: 1, unitPriceCents: 2999 },
      ]),
    ).toBe(5999);
    expect(calculateOrderTotalCents([])).toBe(0);
  });

  test('validateSingleCurrency requires non-empty lines with a single currency', () => {
    expect(validateSingleCurrency([])).toMatchObject({ ok: false, code: 'CONFLICT' });
    expect(validateSingleCurrency([{ currency: 'USD' }, { currency: 'USD' }])).toEqual({
      ok: true,
      currency: 'USD',
    });
    expect(validateSingleCurrency([{ currency: 'USD' }, { currency: 'EUR' }])).toMatchObject({
      ok: false,
      code: 'CONFLICT',
    });
  });

  test('algebraic state transitions model the exact OrderSettlement lifecycle', () => {
    const paid = settlePendingOrder({ status: 'pending_payment' });
    expect(paid).toEqual({ status: 'paid' });
    expect(fulfillPaidOrder(paid)).toEqual({ status: 'fulfilled' });
    expect(cancelOrder(paid)).toEqual({ status: 'cancelled' });
    expect(refundOrder(paid)).toEqual({ status: 'refunded' });

    expect(transitionOrderState({ status: 'pending_payment' }, 'cancelled')).toEqual({
      ok: true,
      previousStatus: 'pending_payment',
      nextState: { status: 'cancelled' },
      restoreStock: true,
    });
    expect(transitionOrderState({ status: 'fulfilled' }, 'cancelled')).toMatchObject({
      ok: false,
      code: 'CONFLICT',
    });

    expect(getAllowedNextOrderStatuses('pending_payment')).toEqual(['paid', 'cancelled']);
    expect(getAllowedNextOrderStatuses('paid')).toEqual(['fulfilled', 'cancelled', 'refunded']);
    expect(getAllowedNextOrderStatuses('fulfilled')).toEqual(['refunded']);
    expect(getAllowedNextOrderStatuses('cancelled')).toEqual([]);
    expect(getAllowedNextOrderStatuses('refunded')).toEqual([]);
  });

  test('canTransitionOrderStatus allows valid transitions and rejects invalid ones', () => {
    expect(canTransitionOrderStatus('pending_payment', 'paid')).toBe(true);
    expect(canTransitionOrderStatus('pending_payment', 'cancelled')).toBe(true);
    expect(canTransitionOrderStatus('pending_payment', 'fulfilled')).toBe(false);

    expect(canTransitionOrderStatus('paid', 'fulfilled')).toBe(true);
    expect(canTransitionOrderStatus('paid', 'cancelled')).toBe(true);
    expect(canTransitionOrderStatus('paid', 'refunded')).toBe(true);

    expect(canTransitionOrderStatus('fulfilled', 'refunded')).toBe(true);
    expect(canTransitionOrderStatus('fulfilled', 'cancelled')).toBe(false);

    expect(canTransitionOrderStatus('cancelled', 'paid')).toBe(false);
    expect(canTransitionOrderStatus('refunded', 'paid')).toBe(false);
  });

  test('shouldRestoreStockOnTransition restores stock only when cancelling pending_payment or paid orders', () => {
    expect(shouldRestoreStockOnTransition('pending_payment', 'cancelled')).toBe(true);
    expect(shouldRestoreStockOnTransition('paid', 'cancelled')).toBe(true);
    expect(shouldRestoreStockOnTransition('fulfilled', 'cancelled')).toBe(false);
    expect(shouldRestoreStockOnTransition('paid', 'fulfilled')).toBe(false);
  });
});
