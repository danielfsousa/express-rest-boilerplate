import type { ReactNode } from 'react';
import { Theme } from './primitives/theme.tsx';
import type { ThemeMode } from './primitives/theme.tsx';

export interface StarterThemeProviderProps {
  mode?: ThemeMode;
  children: ReactNode;
}

/** Root Starter Stone theme provider wrapping the web app and Storybook stories. */
export function StarterThemeProvider({ mode, children }: StarterThemeProviderProps) {
  if (mode !== undefined) {
    return <Theme mode={mode}>{children}</Theme>;
  }
  return <Theme>{children}</Theme>;
}
