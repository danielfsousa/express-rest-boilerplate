import type { StoreBillingSummary } from '@starter/contracts';
import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

export const FREE_PLAN_PUBLISHED_BOOK_LIMIT = 25;

export interface SubscriptionPlanRecord {
  plan: string;
  status: string;
}

export interface SubscriptionSummaryRecord extends SubscriptionPlanRecord {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
}

export interface ResolvedStorePlan {
  plan: 'free' | 'pro';
  status: string;
}

export function resolveStorePlan(sub: SubscriptionPlanRecord | undefined): ResolvedStorePlan {
  if (sub && sub.plan === 'pro' && (sub.status === 'active' || sub.status === 'trialing')) {
    return { plan: 'pro', status: sub.status };
  }
  return { plan: 'free', status: sub?.status ?? 'active' };
}

export function buildStoreBillingSummary(
  sub: SubscriptionSummaryRecord | undefined,
  publishedBookCount: number,
): StoreBillingSummary {
  const { plan, status } = resolveStorePlan(sub);
  return {
    plan,
    status,
    publishedBookCount,
    bookLimit: plan === 'free' ? FREE_PLAN_PUBLISHED_BOOK_LIMIT : null,
    stripeCustomerId: sub?.stripeCustomerId ?? null,
    stripeSubscriptionId: sub?.stripeSubscriptionId ?? null,
  };
}

export function checkPublishBookLimit(
  summary: Pick<StoreBillingSummary, 'bookLimit' | 'publishedBookCount'>,
): DomainResult<{ allowed: true }, 'PLAN_LIMIT_EXCEEDED'> {
  if (summary.bookLimit !== null && summary.publishedBookCount >= summary.bookLimit) {
    return fail(
      'PLAN_LIMIT_EXCEEDED',
      `Free plan allows up to ${String(summary.bookLimit)} published books. Upgrade to Pro for unlimited books.`,
    );
  }
  return { ok: true, allowed: true };
}
