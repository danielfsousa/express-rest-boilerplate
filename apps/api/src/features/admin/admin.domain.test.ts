import { describe, expect, test } from 'vite-plus/test';
import { aggregateAdminOverviewMetrics, validateAdminUserUpdate } from './admin.domain.ts';

describe('admin.domain', () => {
  test('validateAdminUserUpdate prevents self-ban and self-demotion', () => {
    expect(validateAdminUserUpdate('u1', 'u1', { banned: true })).toMatchObject({
      ok: false,
      code: 'VALIDATION_ERROR',
    });
    expect(validateAdminUserUpdate('u1', 'u1', { role: 'user' })).toMatchObject({
      ok: false,
      code: 'VALIDATION_ERROR',
    });
    expect(validateAdminUserUpdate('u1', 'u2', { banned: true })).toEqual({
      ok: true,
      allowed: true,
    });
  });

  test('aggregateAdminOverviewMetrics sums store plans, orders, and revenue', () => {
    expect(
      aggregateAdminOverviewMetrics(
        [
          { plan: 'pro', orderCount: 3, revenueCents: 4500 },
          { plan: 'free', orderCount: 1, revenueCents: 1500 },
        ],
        5,
      ),
    ).toEqual({
      totalStores: 2,
      activeProStores: 1,
      totalUsers: 5,
      totalOrders: 4,
      totalRevenueCents: 6000,
    });
  });
});
