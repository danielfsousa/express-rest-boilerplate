import { m } from '@starter/i18n';
import { Banner, Button, Heading, PageShell, Text, useTheme } from '@starter/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { Moon, Settings, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useSession } from '#/features/auth/index.ts';
import { LocaleSwitcher, useLocale } from '#/features/i18n/index.ts';
import { authClient } from '#/lib/auth-client.ts';
import { getApiBaseUrl } from '#/lib/env.ts';
import { captureWebException } from '#/lib/sentry.ts';

export interface AppLayoutProps {
  title?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function AppLayout({ title, headerActions, children }: AppLayoutProps) {
  const { locale } = useLocale();
  const { mode, setMode } = useTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  const resolvedTitle = title ?? m.app_title({}, { locale });
  const sessionQuery = useSession();
  const sessionData = sessionQuery.data;
  const sessionRecord: { id: string; impersonatedBy?: unknown } | undefined = sessionData?.session;
  const impersonatedBy =
    typeof sessionRecord?.impersonatedBy === 'string' ? sessionRecord.impersonatedBy : null;
  const userRecord: { id: string; email?: string; name?: string; role?: unknown } | undefined =
    sessionData?.user;
  const isAdminUser = userRecord?.role === 'admin';
  const apiDocsUrl = `${getApiBaseUrl()}/docs`;

  const isEffectivelyDark =
    mode === 'dark' ||
    (mode === 'system' &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  function toggleTheme(): void {
    setMode(isEffectivelyDark ? 'light' : 'dark');
  }

  async function handleSignOut(): Promise<void> {
    setSigningOut(true);
    try {
      await authClient.signOut();
      queryClient.clear();
      await navigate({ to: '/' });
    } catch (error: unknown) {
      captureWebException(error, { source: 'AppLayout', action: 'signOut' });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <PageShell
      banner={
        impersonatedBy ? (
          <Banner
            status="warning"
            title={`Impersonating ${sessionData?.user.email ?? 'user'}`}
            description="Actions you perform run as this user."
          >
            <Button
              label="Stop impersonating"
              variant="secondary"
              size="sm"
              onClick={() => {
                void handleStopImpersonating();
              }}
            />
          </Banner>
        ) : undefined
      }
      title={
        <Link to="/" className="no-underline">
          <Heading level={2}>{resolvedTitle}</Heading>
        </Link>
      }
      actions={
        <>
          {headerActions}
          <a href={apiDocsUrl} target="_blank" rel="noreferrer">
            <Button label="API Docs" variant="ghost" size="sm" />
          </a>
          {isAdminUser || impersonatedBy ? (
            <Link to="/admin">
              <Button label="SaaS Admin" variant="secondary" size="sm" />
            </Link>
          ) : null}
          <Link to="/settings" aria-label="Settings">
            <Button variant="ghost" size="sm" aria-label="Settings">
              <Settings className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            aria-label={isEffectivelyDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onPress={toggleTheme}
          >
            {isEffectivelyDark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
          <LocaleSwitcher />
          {userRecord ? (
            <>
              <Text color="secondary">{userRecord.name ?? userRecord.email}</Text>
              <Button
                label="Sign out"
                variant="ghost"
                size="sm"
                isLoading={signingOut}
                onClick={() => {
                  void handleSignOut();
                }}
              />
            </>
          ) : (
            <>
              <Link to="/auth/sign-in">
                <Button label={m.nav_sign_in({}, { locale })} variant="ghost" size="sm" />
              </Link>
              <Link to="/auth/sign-up">
                <Button label={m.nav_get_started({}, { locale })} variant="primary" size="sm" />
              </Link>
            </>
          )}
        </>
      }
    >
      {children}
    </PageShell>
  );
}

async function handleStopImpersonating(): Promise<void> {
  try {
    await authClient.admin.stopImpersonating();
    window.location.assign('/admin');
  } catch (error: unknown) {
    captureWebException(error, { source: 'AppLayout', action: 'stopImpersonating' });
  }
}
