import { createContext, use, useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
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

const STORAGE_KEY = 'starter-theme';
const themeListeners = new Set<() => void>();

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  setMode: () => {},
});

/** Provides Starter Stone light, dark, or system color mode via `data-theme`. */
export function Theme({ mode = 'system', children }: ThemeProps) {
  const storedMode = useSyncExternalStore(subscribeThemeStore, readStoredTheme, () => null);
  const activeMode = storedMode ?? mode;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset['theme'] = activeMode;
    }
  }, [activeMode]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    writeStoredTheme(nextMode);
    for (const listener of themeListeners) {
      listener();
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: activeMode,
      setMode,
    }),
    [activeMode, setMode],
  );

  return (
    <ThemeContext value={value}>
      <div
        data-theme={activeMode}
        className="min-h-screen bg-canvas text-ink font-sans antialiased"
      >
        {children}
      </div>
    </ThemeContext>
  );
}

/** Reads and updates the active Starter Stone theme mode. */
export function useTheme(): ThemeContextValue {
  return use(ThemeContext);
}

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

function subscribeThemeStore(listener: () => void): () => void {
  themeListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      themeListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function readStoredTheme(): ThemeMode | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isThemeMode(stored) ? stored : null;
  } catch {
    return null;
  }
}

function writeStoredTheme(mode: ThemeMode): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
}
