import {
  Badge,
  Button,
  Card,
  Divider,
  Heading,
  HStack,
  SectionCard,
  Text,
  VStack,
} from '@starter/ui';
import { createFileRoute, Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  Blocks,
  Database,
  FileCode2,
  Layers,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { AppLayout } from '../components/app-layout.tsx';
import { useSession } from '../features/auth/index.ts';
import { CreateStoreForm, StoreSwitcher, useStores } from '../features/stores/index.ts';
import { getApiBaseUrl } from '../lib/env.ts';

export const Route = createFileRoute('/')({
  component: HomePage,
});

const ARCHITECTURE_PILLARS = [
  {
    title: 'Hono + OpenAPI 3.1 + Orval SDK',
    description:
      'Type-safe routes generate openapi.json, Scalar API docs, and TanStack Query hooks automatically.',
    badge: 'API & SDK',
    icon: FileCode2,
  },
  {
    title: 'TanStack Start + React 19',
    description:
      'File-based SSR routing, TanStack Query caching, TanStack Form validation, and Paraglide i18n.',
    badge: 'Frontend',
    icon: Zap,
  },
  {
    title: 'Drizzle ORM + PostgreSQL RLS',
    description:
      'Row-Level Security enforces tenant isolation at the database boundary with zero-mock Testcontainers.',
    badge: 'Database',
    icon: Database,
  },
  {
    title: 'Better Auth + Organizations',
    description:
      'Email/password, reset & verification flows, optional GitHub/Google OAuth, RBAC, and admin console.',
    badge: 'Auth',
    icon: ShieldCheck,
  },
  {
    title: 'Tailwind v4 + Base UI + Storybook',
    description:
      'Starter Stone design system tokens shared across web UI primitives and React Email templates.',
    badge: 'Design System',
    icon: Layers,
  },
  {
    title: 'pg-boss + S3 + Local Emulators',
    description:
      'Postgres-native background jobs, realtime WebSockets, Floci S3, Console/Resend/Bird email, and emulated payments.',
    badge: 'Infrastructure',
    icon: Blocks,
  },
] as const;

function HomePage() {
  const { data: session } = useSession();
  const { data: storesData } = useStores({ enabled: Boolean(session?.user) });
  const firstStore = storesData?.stores[0];
  const apiDocsUrl = `${getApiBaseUrl()}/docs`;

  return (
    <AppLayout headerActions={<StoreSwitcher />}>
      <Card padding={8} className="bg-surface">
        <VStack gap={6}>
          <HStack gap={2} align="center" wrap="wrap">
            <Badge label="v2.0" variant="neutral" />
            <Badge label="TypeScript Strict" variant="info" />
            <Badge label="Starter Stone UI" variant="success" />
          </HStack>

          <VStack gap={3} maxWidth={720}>
            <Heading level={1} type="display-2">
              Ship full-stack TypeScript apps with production architecture from day one.
            </Heading>
            <Text type="large" color="secondary">
              A batteries-included monorepo combining Hono, TanStack Start, Drizzle ORM with
              PostgreSQL Row-Level Security, Better Auth, Tailwind CSS v4, Base UI, Storybook, and
              auto-generated TanStack Query SDKs.
            </Text>
          </VStack>

          <HStack gap={3} align="center" wrap="wrap">
            {session?.user && firstStore ? (
              <Link to="/dashboard/$storeSlug" params={{ storeSlug: firstStore.slug }}>
                <Button label="Open Console" variant="primary" size="lg" />
              </Link>
            ) : session?.user ? (
              <a href="#create-store">
                <Button label="Create your first store" variant="primary" size="lg" />
              </a>
            ) : (
              <Link to="/auth/sign-up">
                <Button label="Create an account" variant="primary" size="lg" />
              </Link>
            )}
            <Link to="/s/$storeSlug" params={{ storeSlug: 'default' }}>
              <Button label="Explore Live Demo" variant="secondary" size="lg" />
            </Link>
            <a href={apiDocsUrl} target="_blank" rel="noreferrer">
              <Button variant="ghost" size="lg">
                <span className="inline-flex items-center gap-1.5">
                  Interactive API Docs
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Button>
            </a>
          </HStack>
        </VStack>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {ARCHITECTURE_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <Card key={pillar.title} padding={5}>
              <VStack gap={3}>
                <HStack justify="between" align="center" gap={2}>
                  <div className="flex h-9 w-9 items-center justify-center rounded-element border border-border-hairline bg-surface-muted text-ink">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <Badge label={pillar.badge} variant="neutral" />
                </HStack>
                <VStack gap={1}>
                  <Heading level={3}>{pillar.title}</Heading>
                  <Text color="secondary">{pillar.description}</Text>
                </VStack>
              </VStack>
            </Card>
          );
        })}
      </div>

      <SectionCard
        title="Quickstart"
        description="Bootstrap local Postgres, S3, environment schemas, and Portless HTTPS domains in two commands."
      >
        <div className="rounded-element border border-border-hairline bg-surface-muted p-4 font-mono text-xs text-ink">
          <HStack gap={2} align="center" className="mb-2 text-ink-secondary">
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Terminal</span>
          </HStack>
          <Divider className="mb-3" />
          <VStack gap={1}>
            <code>pnpm run setup</code>
            <code>pnpm run dev:all</code>
          </VStack>
        </div>
      </SectionCard>

      {session?.user ? (
        <section id="create-store">
          <CreateStoreForm />
        </section>
      ) : null}
    </AppLayout>
  );
}
