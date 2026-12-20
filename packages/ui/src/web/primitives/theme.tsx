import { createContext, use, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

export interface ThemeProps {
  mode?: ThemeMode;
  children: ReactNode;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  setMode: () => {},
});

/** Provides Starter Stone light, dark, or system color mode via `data-theme`. */
export function Theme({ mode = 'system', children }: ThemeProps) {
  const [overrideMode, setOverrideMode] = useState<ThemeMode | null>(null);
  const activeMode = overrideMode ?? mode;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: activeMode,
      setMode: setOverrideMode,
    }),
    [activeMode],
  );

  return (
    <ThemeContext value={value}>
      <div data-theme={activeMode} className="min-h-full bg-canvas text-ink font-sans antialiased">
        {children}
      </div>
    </ThemeContext>
  );
}

/** Reads and updates the active Starter Stone theme mode. */
export function useTheme(): ThemeContextValue {
  return use(ThemeContext);
}
