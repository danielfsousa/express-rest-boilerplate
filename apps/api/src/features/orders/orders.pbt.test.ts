import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import type { OrderStatus } from '@starter/contracts';
import { expect } from 'vite-plus/test';
import {
  calculateOrderTotalCents,
  canTransitionOrderStatus,
  shouldRestoreStockOnTransition,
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
