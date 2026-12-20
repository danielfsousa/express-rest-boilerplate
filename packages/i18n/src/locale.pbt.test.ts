import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import { expect } from 'vite-plus/test';
import { isSupportedLocale, resolveLocale, SUPPORTED_LOCALES } from './index.ts';

propTest(
  'resolveLocale always returns a supported locale and is idempotent',
  property(
    gen.oneOf(gen.constantFrom('en', 'pt-BR', 'es', 'fr', ''), gen.string({ maxLength: 12 })),
    (requested) => {
      const resolved = resolveLocale(requested);
      expect(isSupportedLocale(resolved)).toBe(true);
      expect(SUPPORTED_LOCALES).toContain(resolved);
      expect(resolveLocale(resolved)).toBe(resolved);
    },
  ),
);
