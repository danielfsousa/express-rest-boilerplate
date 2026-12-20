import { m } from '@starter/i18n';
import { Banner, Button, Heading, PageShell, useTheme } from '@starter/ui';
import { Link } from '@tanstack/react-router';
import { Moon, Settings, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSession } from '#/features/auth/index.ts';
import { LocaleSwitcher, useLocale } from '#/features/i18n/index.ts';
import { authClient } from '#/lib/auth-client.ts';
import { getApiBaseUrl, isAdminEnabled } from '#/lib/env.ts';

export interface AppLayoutProps {
  title?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

async function handleStopImpersonating() {
  await authClient.admin.stopImpersonating();
  window.location.assign('/admin');
}

export function AppLayout({ title, headerActions, children }: AppLayoutProps) {
  const { locale } = useLocale();
  const { mode, setMode } = useTheme();
  const resolvedTitle = title ?? m.app_title({}, { locale });
  const sessionQuery = useSession();
  const sessionData = sessionQuery.data;
  const sessionRecord: { id: string; impersonatedBy?: unknown } | undefined = sessionData?.session;
  const impersonatedBy =
    typeof sessionRecord?.impersonatedBy === 'string' ? sessionRecord.impersonatedBy : null;
  const userRecord: { id: string; role?: unknown } | undefined = sessionData?.user;
  const isAdminUser = userRecord?.role === 'admin';
  const apiDocsUrl = `${getApiBaseUrl()}/docs`;

  function toggleTheme(): void {
    setMode(mode === 'dark' ? 'light' : 'dark');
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
          {isAdminEnabled() && (isAdminUser || impersonatedBy) ? (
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
            aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onPress={toggleTheme}
          >
            {mode === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
          <LocaleSwitcher />
          <Link to="/auth/sign-in">
            <Button label={m.nav_sign_in({}, { locale })} variant="ghost" size="sm" />
          </Link>
          <Link to="/auth/sign-up">
            <Button label={m.nav_get_started({}, { locale })} variant="primary" size="sm" />
          </Link>
        </>
      }
    >
      {children}
    </PageShell>
  );
}
