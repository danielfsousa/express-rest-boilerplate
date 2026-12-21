import { describe, expect, test } from 'vite-plus/test';
import {
  FREE_PLAN_PUBLISHED_BOOK_LIMIT,
  buildStoreBillingSummary,
  checkPublishBookLimit,
  resolveStorePlan,
} from './billing.domain.ts';

describe('billing.domain', () => {
  test('resolveStorePlan returns pro only when active or trialing', () => {
    expect(resolveStorePlan(undefined)).toEqual({ plan: 'free', status: 'active' });
    expect(resolveStorePlan({ plan: 'pro', status: 'active' })).toEqual({
      plan: 'pro',
      status: 'active',
    });
    expect(resolveStorePlan({ plan: 'pro', status: 'trialing' })).toEqual({
      plan: 'pro',
      status: 'trialing',
    });
    expect(resolveStorePlan({ plan: 'pro', status: 'canceled' })).toEqual({
      plan: 'free',
      status: 'canceled',
    });
  });

  test('buildStoreBillingSummary applies bookLimit only on free plan', () => {
    const freeSummary = buildStoreBillingSummary(undefined, 10);
    expect(freeSummary.plan).toBe('free');
    expect(freeSummary.bookLimit).toBe(FREE_PLAN_PUBLISHED_BOOK_LIMIT);

    const proSummary = buildStoreBillingSummary(
      { plan: 'pro', status: 'active', stripeCustomerId: 'cus_1', stripeSubscriptionId: 'sub_1' },
      100,
    );
    expect(proSummary.plan).toBe('pro');
    expect(proSummary.bookLimit).toBeNull();
  });

  test('checkPublishBookLimit blocks publishing once free cap is reached', () => {
    expect(checkPublishBookLimit({ bookLimit: 25, publishedBookCount: 24 })).toEqual({
      ok: true,
      allowed: true,
    });
    expect(checkPublishBookLimit({ bookLimit: 25, publishedBookCount: 25 })).toMatchObject({
      ok: false,
      code: 'PLAN_LIMIT_EXCEEDED',
    });
    expect(checkPublishBookLimit({ bookLimit: null, publishedBookCount: 500 })).toEqual({
      ok: true,
      allowed: true,
    });
  });
});
