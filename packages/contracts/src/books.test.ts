import { describe, expect, test } from 'vite-plus/test';
import { parseCatalogSearch } from './books.ts';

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
});
