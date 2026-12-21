import { isProEntitledStatus, parseSubscriptionStatus } from '@starter/contracts';
import type { StoreBillingSummary, SubscriptionStatus } from '@starter/contracts';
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
  status: SubscriptionStatus;
}

export function resolveStorePlan(sub: SubscriptionPlanRecord | undefined): ResolvedStorePlan {
  const status = parseSubscriptionStatus(sub?.status);
  if (sub && sub.plan === 'pro' && isProEntitledStatus(sub.status)) {
    return { plan: 'pro', status };
  }
  return { plan: 'free', status };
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
