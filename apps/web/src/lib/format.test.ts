import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import { describe, expect } from 'vite-plus/test';
import { formatCurrency } from './format.ts';

describe('formatCurrency', () => {
  propTest(
    'formats arbitrary non-negative cents across supported currencies and locales without throwing or producing NaN',
    property(
      gen.int({ min: 0, max: 100_000_000 }),
      gen.constantFrom('USD', 'EUR', 'BRL'),
      gen.constantFrom('en-US', 'pt-BR'),
      (priceCents, currency, locale) => {
        const formatted = formatCurrency(priceCents, currency, locale);
        expect(formatted.length).toBeGreaterThan(0);
        expect(formatted).not.toContain('NaN');
      },
    ),
  );
});
