import { z } from 'zod';

export const storePlanSchema = z.enum(['free', 'pro']);

export type StorePlan = z.infer<typeof storePlanSchema>;

export const subscriptionStatusSchema = z.enum([
  'incomplete',
  'active',
  'trialing',
  'past_due',
  'canceled',
]);

export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>;

export const SUBSCRIPTION_PRO_ENTITLED: Record<SubscriptionStatus, boolean> = {
  incomplete: false,
  active: true,
  trialing: true,
  past_due: false,
  canceled: false,
};

export function parseSubscriptionStatus(status: string | undefined): SubscriptionStatus {
  const parsed = subscriptionStatusSchema.safeParse(status);
  return parsed.success ? parsed.data : 'active';
}

export function isProEntitledStatus(status: string | undefined): boolean {
  const parsed = subscriptionStatusSchema.safeParse(status);
  return parsed.success && SUBSCRIPTION_PRO_ENTITLED[parsed.data];
}

export const storeBillingSummarySchema = z.object({
  plan: storePlanSchema,
  status: subscriptionStatusSchema,
  publishedBookCount: z.number().int().min(0),
  bookLimit: z.number().int().nullable(),
  stripeCustomerId: z.string().nullable(),
  stripeSubscriptionId: z.string().nullable(),
});

export type StoreBillingSummary = z.infer<typeof storeBillingSummarySchema>;

export const upgradeStoreResponseSchema = z.object({
  plan: storePlanSchema,
  status: subscriptionStatusSchema,
  checkoutUrl: z.string().nullable(),
});

export type UpgradeStoreResponse = z.infer<typeof upgradeStoreResponseSchema>;
