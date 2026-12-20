import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import type { Decorator } from '@storybook/react-vite';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { LocaleProvider } from '../../web/src/features/i18n/index.ts';

type StoryComponent = () => ReactNode;
const emptyRouteComponent = () => null;

function createWebStoryRouter(Story: StoryComponent) {
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const storyRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: Story,
  });
  const routeStubs = [
    createRoute({ getParentRoute: () => rootRoute, path: 'admin', component: emptyRouteComponent }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: 'settings',
      component: emptyRouteComponent,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: 'auth/forgot-password',
      component: emptyRouteComponent,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: 'auth/sign-in',
      component: emptyRouteComponent,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: 'auth/sign-up',
      component: emptyRouteComponent,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: 'dashboard/$storeSlug',
      component: emptyRouteComponent,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: 's/$storeSlug',
      component: emptyRouteComponent,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: 's/$storeSlug/books/$bookId',
      component: emptyRouteComponent,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: 's/$storeSlug/orders/$orderId',
      component: emptyRouteComponent,
    }),
  ];
  const routeTree = rootRoute.addChildren([storyRoute, ...routeStubs]);

  return createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
}

function WebStoryProviders({ renderStory }: { renderStory: StoryComponent }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, staleTime: 30_000 },
          mutations: { retry: false },
        },
      }),
  );
  const router = useMemo(() => createWebStoryRouter(renderStory), [renderStory]);

  return (
    <QueryClientProvider client={queryClient}>
      <LocaleProvider enabled>
        <RouterProvider router={router} />
      </LocaleProvider>
    </QueryClientProvider>
  );
}

export const withWebProviders: Decorator = (Story, context) => {
  const renderStory = () => Story(context);
  return <WebStoryProviders renderStory={renderStory} />;
};
