import { eq } from 'drizzle-orm';
import type { DbExecutor } from './client.ts';
import { withStoreContext } from './context.ts';
import { books, organization } from './schema/index.ts';

export const DEFAULT_STORE_ID = 'default-store';
export const DEFAULT_STORE_SLUG = 'default';
export const DEFAULT_STORE_NAME = 'Default Bookstore';

const SAMPLE_BOOKS = [
  {
    sku: 'BP-TS-001',
    title: 'Type-Safe Full-Stack Architecture',
    author: 'Ada Lovelace',
    description:
      'End-to-end patterns for Hono, OpenAPI 3.1, Drizzle ORM with PostgreSQL Row-Level Security, and TanStack Start.',
    priceCents: 2900,
    currency: 'USD',
    stock: 25,
    published: true,
  },
  {
    sku: 'BP-PG-002',
    title: 'Multi-Tenant PostgreSQL in Practice',
    author: 'Grace Hopper',
    description:
      'Designing strict tenant isolation with Row-Level Security, atomic stock reservations, and pg-boss queues.',
    priceCents: 3400,
    currency: 'USD',
    stock: 18,
    published: true,
  },
  {
    sku: 'BP-UI-003',
    title: 'Starter Stone Design Systems',
    author: 'Dieter Rams',
    description:
      'Building calm, accessible interfaces with Tailwind CSS v4 tokens, Base UI primitives, and Storybook.',
    priceCents: 2400,
    currency: 'USD',
    stock: 40,
    published: true,
  },
  {
    sku: 'BP-QA-004',
    title: 'Low-Mock Testing & Formal Verification',
    author: 'Leslie Lamport',
    description:
      'Combining Testcontainers, Playwright journeys, property-based tests, and TLA+ state-machine proofs.',
    priceCents: 3900,
    currency: 'USD',
    stock: 12,
    published: true,
  },
] as const;

export async function ensureDefaultStore(db: DbExecutor): Promise<void> {
  await db
    .insert(organization)
    .values({
      id: DEFAULT_STORE_ID,
      slug: DEFAULT_STORE_SLUG,
      name: DEFAULT_STORE_NAME,
      metadata: JSON.stringify({ lowStockThreshold: 5 }),
    })
    .onConflictDoNothing({ target: organization.id });
}

export async function seedDevelopmentData(db: DbExecutor): Promise<{ booksInserted: number }> {
  await ensureDefaultStore(db);

  let booksInserted = 0;
  await withStoreContext(db, DEFAULT_STORE_ID, async (tx) => {
    const existing = await tx
      .select({ sku: books.sku })
      .from(books)
      .where(eq(books.storeId, DEFAULT_STORE_ID));
    const existingSkus = new Set(existing.map((row) => row.sku));

    for (const book of SAMPLE_BOOKS) {
      if (existingSkus.has(book.sku)) {
        continue;
      }
      await tx.insert(books).values({
        ...book,
        storeId: DEFAULT_STORE_ID,
      });
      booksInserted += 1;
    }
  });

  return { booksInserted };
}
