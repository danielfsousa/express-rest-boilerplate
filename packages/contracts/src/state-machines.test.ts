import { describe, expect, test } from 'vite-plus/test';
import {
  canTransitionStoreExportStatus,
  getMerchantOrderActions,
  isPendingStoreExportStatus,
  isProEntitledStatus,
  parseSubscriptionStatus,
} from './index.ts';

describe('shared contract state machines', () => {
  test('store export lifecycle transitions and pending predicate', () => {
    expect(canTransitionStoreExportStatus('queued', 'processing')).toBe(true);
    expect(canTransitionStoreExportStatus('processing', 'completed')).toBe(true);
    expect(canTransitionStoreExportStatus('processing', 'failed')).toBe(true);
    expect(canTransitionStoreExportStatus('failed', 'processing')).toBe(true);
    expect(canTransitionStoreExportStatus('completed', 'processing')).toBe(false);
    expect(canTransitionStoreExportStatus('queued', 'completed')).toBe(false);

    expect(isPendingStoreExportStatus('queued')).toBe(true);
    expect(isPendingStoreExportStatus('processing')).toBe(true);
    expect(isPendingStoreExportStatus('completed')).toBe(false);
    expect(isPendingStoreExportStatus('failed')).toBe(false);
  });

  test('subscription status entitlements and parsing', () => {
    expect(isProEntitledStatus('active')).toBe(true);
    expect(isProEntitledStatus('trialing')).toBe(true);
    expect(isProEntitledStatus('incomplete')).toBe(false);
    expect(isProEntitledStatus('past_due')).toBe(false);
    expect(isProEntitledStatus('canceled')).toBe(false);
    expect(isProEntitledStatus(undefined)).toBe(false);

    expect(parseSubscriptionStatus('trialing')).toBe('trialing');
    expect(parseSubscriptionStatus('unknown')).toBe('active');
    expect(parseSubscriptionStatus(undefined)).toBe('active');
  });

  test('merchant order actions match the order lifecycle', () => {
    expect(getMerchantOrderActions('pending_payment')).toEqual(['cancelled']);
    expect(getMerchantOrderActions('paid')).toEqual(['fulfilled', 'cancelled', 'refunded']);
    expect(getMerchantOrderActions('fulfilled')).toEqual(['refunded']);
    expect(getMerchantOrderActions('cancelled')).toEqual([]);
    expect(getMerchantOrderActions('refunded')).toEqual([]);
  });
});
