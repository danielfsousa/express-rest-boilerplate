import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import { describe, expect, test } from 'vite-plus/test';
import { parseCatalogSearch } from './books.ts';
import { storeSlugSchema } from './stores.ts';

const slugSegmentGen = gen
  .array(gen.constantFrom('a', 'b', 'c', 'x', 'y', '0', '1', '9'), { minLength: 1, maxLength: 5 })
  .map((chars) => chars.join(''));

describe('packages/contracts books search parser', () => {
  test('parses valid query strings and numeric offsets', () => {
    expect(parseCatalogSearch({ q: 'rust', offset: 20 })).toEqual({
      q: 'rust',
      offset: 20,
    });
  });

  test('coerces string offsets and drops empty or invalid values', () => {
    expect(parseCatalogSearch({ q: '', offset: '40' })).toEqual({
      q: undefined,
      offset: 40,
    });
    expect(parseCatalogSearch({ q: 'books', offset: -5 })).toEqual({
      q: 'books',
      offset: undefined,
    });
    expect(parseCatalogSearch({ offset: 'not-a-number' })).toEqual({
      q: undefined,
      offset: undefined,
    });
    expect(parseCatalogSearch({})).toEqual({
      q: undefined,
      offset: undefined,
    });
  });

  propTest(
    'parseCatalogSearch never throws on arbitrary query/offset values and always normalizes offset > 0',
    property(
      gen.oneOf(gen.string({ maxLength: 20 }), gen.constantFrom(undefined, null, 0, 42)),
      gen.oneOf(
        gen.int({ min: -20, max: 100 }),
        gen.string({ maxLength: 10 }),
        gen.constantFrom(undefined, null, Number.NaN),
      ),
      (q, offset) => {
        const parsed = parseCatalogSearch({ q, offset });
        if (parsed.q !== undefined) {
          expect(parsed.q.length).toBeGreaterThan(0);
        }
        if (parsed.offset !== undefined) {
          expect(Number.isInteger(parsed.offset)).toBe(true);
          expect(parsed.offset).toBeGreaterThan(0);
        }
      },
    ),
  );

  propTest(
    'storeSlugSchema accepts valid kebab-case slugs and rejects leading/trailing/double hyphens',
    property(gen.array(slugSegmentGen, { minLength: 1, maxLength: 4 }), (segments) => {
      const slug = segments.join('-');
      if (slug.length >= 2 && slug.length <= 64) {
        expect(storeSlugSchema.safeParse(slug).success).toBe(true);
      }
      expect(storeSlugSchema.safeParse(`-${slug}`).success).toBe(false);
      expect(storeSlugSchema.safeParse(`${slug}-`).success).toBe(false);
      expect(storeSlugSchema.safeParse(`${slug}--a`).success).toBe(false);
    }),
  );
});
