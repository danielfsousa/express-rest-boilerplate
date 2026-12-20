import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import { expect } from 'vite-plus/test';
import { isSupportedLocale, resolveLocale, SUPPORTED_LOCALES } from './index.ts';

propTest(
  'resolveLocale always returns a supported locale, is idempotent, and falls back to en when disabled',
  property(
    gen.oneOf(gen.constantFrom('en', 'pt-BR', 'es', 'fr', ''), gen.string({ maxLength: 12 })),
    gen.bool(),
    (requested, enabled) => {
      const resolved = resolveLocale(requested, enabled);
      expect(isSupportedLocale(resolved)).toBe(true);
      expect(SUPPORTED_LOCALES).toContain(resolved);

      if (!enabled) {
        expect(resolved).toBe('en');
      } else {
        expect(resolveLocale(resolved, true)).toBe(resolved);
      }
    },
  ),
);
