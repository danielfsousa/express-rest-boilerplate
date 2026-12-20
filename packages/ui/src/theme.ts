import { starterDarkTokens, starterLightTokens } from './tokens.ts';
import type { ResolvedDesignTokens } from './tokens.ts';

export interface StarterTheme {
  name: string;
  light: ResolvedDesignTokens;
  dark: ResolvedDesignTokens;
}

export const starterTheme: StarterTheme = {
  name: 'Starter Stone',
  light: starterLightTokens,
  dark: starterDarkTokens,
};
