import { m } from '@starter/i18n';
import { Banner, Button, Heading, PageShell, Text, useTheme } from '@starter/ui';
import { Link } from '@tanstack/react-router';
import { Moon, Settings, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSession, useSignOut } from '#/features/auth/index.ts';
import { LocaleSwitcher, useLocale } from '#/features/i18n/index.ts';
import { authClient } from '#/lib/auth-client.ts';
import { getApiDocsUrl } from '#/lib/env.ts';
import { captureWebException } from '#/lib/sentry.ts';

export interface AppLayoutProps {
  title?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function AppLayout({ title, headerActions, children }: AppLayoutProps) {
  const { locale } = useLocale();
  const { resolvedMode, setMode } = useTheme();
  const { signingOut, signOut } = useSignOut('AppLayout');

  const resolvedTitle = title ?? m.app_title({}, { locale });
  const sessionQuery = useSession();
  const sessionData = sessionQuery.data;
  const sessionRecord: { id: string; impersonatedBy?: unknown } | undefined = sessionData?.session;
  const impersonatedBy =
    typeof sessionRecord?.impersonatedBy === 'string' ? sessionRecord.impersonatedBy : null;
  const userRecord: { id: string; email?: string; name?: string; role?: unknown } | undefined =
    sessionData?.user;
  const isAdminUser = userRecord?.role === 'admin';
  const apiDocsUrl = getApiDocsUrl();
  const isEffectivelyDark = resolvedMode === 'dark';

  function toggleTheme(): void {
    setMode(isEffectivelyDark ? 'light' : 'dark');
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
              onPress={() => {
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
                label={m.nav_sign_out({}, { locale })}
                variant="ghost"
                size="sm"
                isLoading={signingOut}
                onPress={() => {
                  void signOut();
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
    const result = await authClient.admin.stopImpersonating();
    if (
      typeof result === 'object' &&
      result !== null &&
      'error' in result &&
      result.error !== null &&
      result.error !== undefined
    ) {
      captureWebException(result.error, { source: 'AppLayout', action: 'stopImpersonating' });
      return;
    }
    window.location.assign('/admin');
  } catch (error: unknown) {
    captureWebException(error, { source: 'AppLayout', action: 'stopImpersonating' });
  }
}
