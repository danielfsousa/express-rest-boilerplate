import { fail } from '#/errors.ts';
import type { DomainResult } from '#/errors.ts';

export const ALLOWED_COVER_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

export const MAX_COVER_BYTES = 5 * 1024 * 1024;

export function validateBookCoverFile(file: {
  type: string;
  size: number;
}): DomainResult<{ extension: string }, 'VALIDATION_ERROR' | 'PAYLOAD_TOO_LARGE'> {
  const extension = ALLOWED_COVER_TYPES.get(file.type);
  if (!extension) {
    return fail('VALIDATION_ERROR', 'Cover must be image/jpeg, image/png, or image/webp');
  }
  if (file.size > MAX_COVER_BYTES) {
    return fail('PAYLOAD_TOO_LARGE', 'Cover image exceeds 5 MB limit');
  }
  return { ok: true, extension };
}

export function canViewBook(book: { published: boolean }, isStoreMember: boolean): boolean {
  return isStoreMember || book.published;
}
