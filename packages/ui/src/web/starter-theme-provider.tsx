import type { ReactNode } from 'react';
import { Theme } from './primitives/theme.tsx';
import type { ThemeMode } from './primitives/theme.tsx';

export interface StarterThemeProviderProps {
  mode?: ThemeMode;
  children: ReactNode;
}

/** Root Starter Stone theme provider wrapping the web app and Storybook stories. */
export function StarterThemeProvider({ mode = 'system', children }: StarterThemeProviderProps) {
  return <Theme mode={mode}>{children}</Theme>;
}
