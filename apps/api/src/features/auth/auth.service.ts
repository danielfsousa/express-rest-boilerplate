import { stripe as stripePlugin } from '@better-auth/stripe';
import {
  account,
  invitation,
  member,
  organization,
  session,
  subscription,
  user,
  verification,
} from '@starter/db';
import type { Database } from '@starter/db';
import { EMAIL_TEMPLATES } from '@starter/email';
import type { Mailer } from '@starter/email';
import { resolveLocale } from '@starter/i18n';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin as adminPlugin, organization as organizationPlugin } from 'better-auth/plugins';
import type Stripe from 'stripe';

export interface SocialOAuthConfig {
  github?: { clientId: string; clientSecret: string } | undefined;
  google?: { clientId: string; clientSecret: string } | undefined;
}

type BetterAuthSocialProviders = NonNullable<Parameters<typeof betterAuth>[0]['socialProviders']>;

export interface CreateAuthOptions {
  db: Database;
  secret: string;
  baseURL: string;
  trustedOrigins: Array<string>;
  mailer?: Mailer | undefined;
  i18nEnabled?: boolean | undefined;
  adminEnabled?: boolean | undefined;
  billingEnabled?: boolean | undefined;
  stripeClient?: Stripe | undefined;
  stripeWebhookSecret?: string | undefined;
  proPriceId?: string | undefined;
  socialProviders?: SocialOAuthConfig | undefined;
}

export function createAuth({
  db,
  secret,
  baseURL,
  trustedOrigins,
  mailer,
  i18nEnabled = true,
  adminEnabled = true,
  billingEnabled = false,
  stripeClient,
  stripeWebhookSecret,
  proPriceId = 'price_pro_monthly',
  socialProviders,
}: CreateAuthOptions) {
  const plugins = [
    organizationPlugin({
      async sendInvitationEmail(data) {
        if (!mailer) {
          return;
        }
        const inviteUrl = `${baseURL.replace(/\/+$/, '')}/api/auth/organization/accept-invitation?id=${encodeURIComponent(data.id)}`;
        await mailer.send({
          to: data.email,
          subject: `You were invited to join ${data.organization.name}`,
          html: `<p>${data.inviter.user.name} invited you to join <strong>${data.organization.name}</strong>.</p><p><a href="${inviteUrl}">Accept invitation</a></p>`,
          text: `${data.inviter.user.name} invited you to join ${data.organization.name}. Accept invitation: ${inviteUrl}`,
        });
      },
    }),
    ...(adminEnabled ? [adminPlugin()] : []),
    ...(billingEnabled && stripeClient && stripeWebhookSecret
      ? [
          stripePlugin({
            stripeClient,
            stripeWebhookSecret,
            createCustomerOnSignUp: false,
            subscription: {
              enabled: true,
              plans: [
                { name: 'free', priceId: 'price_free' },
                { name: 'pro', priceId: proPriceId },
              ],
            },
          }),
        ]
      : []),
  ];

  const enabledSocialProviders: BetterAuthSocialProviders = {};
  if (socialProviders?.github?.clientId && socialProviders.github.clientSecret) {
    enabledSocialProviders.github = socialProviders.github;
  }
  if (socialProviders?.google?.clientId && socialProviders.google.clientSecret) {
    enabledSocialProviders.google = socialProviders.google;
  }

  return betterAuth({
    secret,
    baseURL,
    trustedOrigins,
    socialProviders: enabledSocialProviders,
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user,
        session,
        account,
        verification,
        organization,
        member,
        invitation,
        subscription,
      },
    }),
    emailAndPassword: {
      enabled: true,
      async sendResetPassword({ user: targetUser, url }, request) {
        if (!mailer) {
          return;
        }
        const locale = extractRequestLocale(request, i18nEnabled);
        await mailer.sendTemplate({
          to: targetUser.email,
          slug: EMAIL_TEMPLATES.PASSWORD_RESET,
          language: locale,
          parameters: {
            name: targetUser.name,
            reset_url: url,
          },
        });
      },
    },
    emailVerification: {
      async sendVerificationEmail({ user: targetUser, url }) {
        if (!mailer) {
          return;
        }
        await mailer.send({
          to: targetUser.email,
          subject: 'Verify your email address',
          html: `<p>Hi ${targetUser.name},</p><p>Verify your email address by visiting <a href="${url}">this link</a>.</p>`,
          text: `Hi ${targetUser.name},\n\nVerify your email address: ${url}`,
        });
      },
    },
    databaseHooks: {
      user: {
        create: {
          async after(createdUser) {
            if (!mailer) {
              return;
            }
            const locale = resolveLocale(undefined, i18nEnabled);
            await mailer.sendTemplate({
              to: createdUser.email,
              slug: EMAIL_TEMPLATES.WELCOME,
              language: locale,
              parameters: {
                name: createdUser.name,
              },
            });
          },
        },
      },
    },
    plugins,
  });
}

export type AuthInstance = ReturnType<typeof createAuth>;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  impersonatedBy: string | null;
}

export async function getSessionUser(
  auth: AuthInstance,
  headers: Headers,
): Promise<SessionUser | null> {
  const result = await auth.api.getSession({ headers });
  if (!result) {
    return null;
  }
  const userRecord: { id: string; role?: unknown } = result.user;
  const sessionRecord: { id: string; impersonatedBy?: unknown } = result.session;
  return {
    id: result.user.id,
    email: result.user.email,
    name: result.user.name,
    role: userRecord.role === 'admin' ? 'admin' : 'user',
    impersonatedBy:
      typeof sessionRecord.impersonatedBy === 'string' ? sessionRecord.impersonatedBy : null,
  };
}

function extractRequestLocale(request: Request | undefined, i18nEnabled: boolean) {
  const raw = request?.headers.get('accept-language')?.split(',')[0]?.trim();
  return resolveLocale(raw, i18nEnabled);
}
