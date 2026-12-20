import { Banner, Button, PageShell, SectionCard, Text, VStack } from '@starter/ui';
import { createRootRoute, HeadContent, Link, Outlet, Scripts } from '@tanstack/react-router';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useSelector } from '@tanstack/react-store';
import { useEffect } from 'react';
import { AppProviders } from '../app/providers.tsx';
import { localeStore } from '../features/i18n/locale-provider.tsx';
import { captureWebException, getErrorMessage, initWebSentry } from '../lib/sentry.ts';
import layersCssUrl from '../styles/layers.css?url';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'typescript-blueprint' },
    ],
    links: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Montserrat:wght@600;700&display=swap',
      },
      { rel: 'stylesheet', href: layersCssUrl },
    ],
  }),
  component: RootDocument,
  errorComponent: RootErrorBoundary,
  notFoundComponent: RootNotFound,
});

function RootDocument() {
  const locale = useSelector(localeStore, (state) => state.locale);
  useEffect(() => {
    initWebSentry();
  }, []);
  return (
    <html lang={locale}>
      <head>
        <HeadContent />
      </head>
      <body>
        <AppProviders>
          <Outlet />
        </AppProviders>
        <Scripts />
      </body>
    </html>
  );
}

function RootErrorBoundary({ error, reset }: ErrorComponentProps) {
  useEffect(() => {
    captureWebException(error, { source: 'RootErrorBoundary' });
  }, [error]);

  const message = getErrorMessage(error, 'An unexpected error occurred.');

  return (
    <PageShell title="Something went wrong" subtitle="An unhandled application error was caught.">
      <SectionCard>
        <VStack gap={4}>
          <Banner status="error" title="Application error" description={message} />
          <div className="flex items-center gap-2">
            <Button label="Try again" variant="primary" onPress={reset} />
            <Link to="/">
              <Button label="Go home" variant="secondary" />
            </Link>
          </div>
        </VStack>
      </SectionCard>
    </PageShell>
  );
}

function RootNotFound() {
  return (
    <PageShell title="Page not found" subtitle="The page you requested does not exist.">
      <SectionCard>
        <VStack gap={4}>
          <Text color="secondary">
            Check the URL or return to the home page to continue navigating.
          </Text>
          <div>
            <Link to="/">
              <Button label="Return home" variant="primary" />
            </Link>
          </div>
        </VStack>
      </SectionCard>
    </PageShell>
  );
}
