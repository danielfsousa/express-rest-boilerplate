import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import type { OrderStatus } from '@starter/contracts';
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

const ALL_STATUSES: ReadonlyArray<OrderStatus> = [
  'pending_payment',
  'paid',
  'fulfilled',
  'cancelled',
  'refunded',
];

const lineItemGen = gen.record({
  quantity: gen.int({ min: 0, max: 20 }),
  unitPriceCents: gen.int({ min: 0, max: 50_000 }),
});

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

  propTest(
    'calculateOrderTotalCents is non-negative and additive across concatenated item lists',
    property(
      gen.array(lineItemGen, { minLength: 0, maxLength: 8 }),
      gen.array(lineItemGen, { minLength: 0, maxLength: 8 }),
      (first, second) => {
        const totalA = calculateOrderTotalCents(first);
        const totalB = calculateOrderTotalCents(second);
        const combined = calculateOrderTotalCents([...first, ...second]);

        expect(totalA).toBeGreaterThanOrEqual(0);
        expect(totalB).toBeGreaterThanOrEqual(0);
        expect(combined).toBe(totalA + totalB);
      },
    ),
  );

  propTest(
    'calculateOrderTotalCents scales linearly with item quantity',
    property(
      gen.int({ min: 1, max: 10 }),
      gen.int({ min: 0, max: 10_000 }),
      gen.int({ min: 1, max: 5 }),
      (qty, price, multiplier) => {
        const base = calculateOrderTotalCents([{ quantity: qty, unitPriceCents: price }]);
        const scaled = calculateOrderTotalCents([
          { quantity: qty * multiplier, unitPriceCents: price },
        ]);
        expect(scaled).toBe(base * multiplier);
      },
    ),
  );

  propTest(
    'order status transitions never allow self-loops or regression to pending_payment',
    property(gen.constantFrom(...ALL_STATUSES), gen.constantFrom(...ALL_STATUSES), (from, to) => {
      if (from === to) {
        expect(canTransitionOrderStatus(from, to)).toBe(false);
      }
      if (to === 'pending_payment') {
        expect(canTransitionOrderStatus(from, to)).toBe(false);
      }
      if (from === 'cancelled' || from === 'refunded') {
        expect(canTransitionOrderStatus(from, to)).toBe(false);
      }
      if (shouldRestoreStockOnTransition(from, to)) {
        expect(to).toBe('cancelled');
        expect(canTransitionOrderStatus(from, to)).toBe(true);
      }
    }),
  );
});
