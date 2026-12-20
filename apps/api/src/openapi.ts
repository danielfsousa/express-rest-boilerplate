export const OPENAPI_DOCUMENT_CONFIG = {
  openapi: '3.1.0',
  info: {
    title: 'typescript-blueprint API',
    version: '2.0.0',
    description: [
      'Full-stack TypeScript API built with **Hono**, **@hono/zod-openapi**, **Drizzle ORM** (PostgreSQL Row-Level Security), **Better Auth**, and **pg-boss**.',
      '',
      '### Authentication',
      'Protected endpoints use HTTP-only session cookies issued by Better Auth (`/api/auth/*`).',
      '',
      '### Multi-Tenancy',
      'Tenant-scoped routes under `/api/v1/stores/:storeSlug/*` enforce PostgreSQL Row-Level Security via `withStoreContext`.',
      '',
      '### Local Emulation',
      'Payments default to an in-memory / `vercel-labs/emulate` fake payment gateway and transactional email supports Console, Resend, or Bird adapters with zero external accounts required.',
    ].join('\n'),
  },
  servers: [
    { url: 'http://127.0.0.1:3001', description: 'Local API server' },
    { url: 'https://api.typescript-blueprint.localhost', description: 'Portless local HTTPS' },
  ],
  tags: [
    { name: 'Health', description: 'Liveness and database readiness probes' },
    { name: 'Stores', description: 'Multi-tenant workspace & store management' },
    { name: 'Books', description: 'Tenant-scoped catalog CRUD and cover uploads' },
    { name: 'Orders', description: 'Customer checkout, order tracking, and fulfillment' },
    { name: 'Exports', description: 'Asynchronous CSV exports via pg-boss and S3' },
    { name: 'Billing', description: 'Fake / emulated payment checkout and plan management' },
    { name: 'Admin', description: 'Platform administration and user impersonation' },
  ],
};

export const SCALAR_DOCS_CONFIG = {
  url: '/openapi.json',
  pageTitle: 'typescript-blueprint — API Reference',
  theme: 'saturn' as const,
  layout: 'modern' as const,
  defaultHttpClient: {
    targetKey: 'js' as const,
    clientKey: 'fetch' as const,
  },
  customCss: `
    @import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Montserrat:wght@600;700&display=swap');
    :root {
      --scalar-font: 'Figtree', -apple-system, BlinkMacSystemFont, sans-serif;
      --scalar-font-code: 'JetBrains Mono', 'SF Mono', monospace;
    }
    .light-mode {
      --scalar-background-1: #fafafa;
      --scalar-background-2: #ffffff;
      --scalar-background-3: #f3f3f2;
      --scalar-color-1: #171717;
      --scalar-color-2: #4d4d4d;
      --scalar-color-3: #7d7d7d;
      --scalar-border-color: #ebebeb;
      --scalar-color-accent: #171717;
    }
    .dark-mode {
      --scalar-background-1: #111110;
      --scalar-background-2: #191918;
      --scalar-background-3: #262624;
      --scalar-color-1: #f5f5f4;
      --scalar-color-2: #b5b5b0;
      --scalar-color-3: #787873;
      --scalar-border-color: #2e2e2b;
      --scalar-color-accent: #f5f5f4;
    }
    h1, h2, h3 {
      font-family: 'Montserrat', 'Figtree', sans-serif !important;
      letter-spacing: -0.015em;
    }
  `,
};
