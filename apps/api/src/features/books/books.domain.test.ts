import { describe, expect, test } from 'vite-plus/test';
import { MAX_COVER_BYTES, canViewBook, validateBookCoverFile } from './books.domain.ts';

describe('books.domain', () => {
  test('validateBookCoverFile accepts jpeg, png, and webp within size limit', () => {
    expect(validateBookCoverFile({ type: 'image/png', size: 1024 })).toEqual({
      ok: true,
      extension: 'png',
    });
    expect(validateBookCoverFile({ type: 'image/jpeg', size: MAX_COVER_BYTES })).toEqual({
      ok: true,
      extension: 'jpg',
    });
  });

  test('validateBookCoverFile rejects unsupported MIME types and oversized files', () => {
    expect(validateBookCoverFile({ type: 'application/pdf', size: 100 })).toMatchObject({
      ok: false,
      code: 'VALIDATION_ERROR',
    });
    expect(validateBookCoverFile({ type: 'image/webp', size: MAX_COVER_BYTES + 1 })).toMatchObject({
      ok: false,
      code: 'PAYLOAD_TOO_LARGE',
    });
  });

  test('canViewBook hides unpublished books from non-members', () => {
    expect(canViewBook({ published: true }, false)).toBe(true);
    expect(canViewBook({ published: false }, false)).toBe(false);
    expect(canViewBook({ published: false }, true)).toBe(true);
  });
});
