import { describe, expect, test } from 'vite-plus/test';
import { resolveStarterTokens, starterDarkTokens, starterLightTokens } from './index.ts';

describe('@starter/ui', () => {
  test('resolves concrete light and dark tokens from Starter Stone theme', () => {
    const light = resolveStarterTokens('light');
    const dark = resolveStarterTokens('dark');

    expect(light).toEqual(starterLightTokens);
    expect(dark).toEqual(starterDarkTokens);

    for (const value of [...Object.values(light.colors), ...Object.values(dark.colors)]) {
      expect(value).not.toContain('var(');
      expect(value).not.toContain('light-dark(');
    }

    expect(dark.colors.canvas).not.toBe(light.colors.canvas);
    expect(dark.colors.surface).not.toBe(light.colors.surface);
    expect(dark.colors.ink).not.toBe(light.colors.ink);

    expect(light.typography.bodyFamily).toContain('Figtree');
    expect(light.radii.container.length).toBeGreaterThan(0);
  });
});
