import type { Book, UpdateBookInput } from '@starter/contracts';
import type { books } from '@starter/db';

export const ALLOWED_COVER_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

export const MAX_COVER_BYTES = 5 * 1024 * 1024;

export function toBook(row: typeof books.$inferSelect, storeSlug: string): Book {
  return {
    id: row.id,
    storeId: row.storeId,
    sku: row.sku,
    title: row.title,
    author: row.author,
    description: row.description,
    priceCents: row.priceCents,
    currency: row.currency,
    stock: row.stock,
    coverKey: row.coverKey,
    coverUrl: row.coverKey ? buildBookCoverUrl(storeSlug, row.id) : null,
    published: row.published,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function buildBookCoverUrl(storeSlug: string, bookId: string): string {
  return `/api/v1/stores/${encodeURIComponent(storeSlug)}/books/${encodeURIComponent(bookId)}/cover`;
}

export function buildBookUpdatePatch(input: UpdateBookInput): Partial<typeof books.$inferInsert> {
  const patch: Partial<typeof books.$inferInsert> = { updatedAt: new Date() };
  if (input.sku !== undefined) {
    patch.sku = input.sku;
  }
  if (input.title !== undefined) {
    patch.title = input.title;
  }
  if (input.author !== undefined) {
    patch.author = input.author;
  }
  if (input.description !== undefined) {
    patch.description = input.description;
  }
  if (input.priceCents !== undefined) {
    patch.priceCents = input.priceCents;
  }
  if (input.currency !== undefined) {
    patch.currency = input.currency;
  }
  if (input.stock !== undefined) {
    patch.stock = input.stock;
  }
  if (input.published !== undefined) {
    patch.published = input.published;
  }
  return patch;
}

export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  if ('code' in error && error.code === '23505') {
    return true;
  }
  if ('cause' in error) {
    return isUniqueViolation(error.cause);
  }
  return false;
}
