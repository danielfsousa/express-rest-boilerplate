import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactNode } from 'react';
import type { ResolvedThemeMode } from '../../tokens.ts';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeContextValue {
  mode: ThemeMode;
  resolvedMode: ResolvedThemeMode;
  setMode: (mode: ThemeMode) => void;
}

export interface ThemeProps {
  mode?: ThemeMode;
  children: ReactNode;
}

const STORAGE_KEY = 'starter-theme';
const themeListeners = new Set<() => void>();
let inMemoryTheme: ThemeMode | null = null;

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  resolvedMode: 'light',
  setMode: () => {},
});

/** Provides Starter Stone light, dark, or system color mode via `data-theme`. */
export function Theme({ mode, children }: ThemeProps) {
  const isControlled = mode !== undefined;
  const [prevPropMode, setPrevPropMode] = useState<ThemeMode | undefined>(mode);
  const [controlledOverride, setControlledOverride] = useState<ThemeMode | null>(null);
  if (prevPropMode !== mode) {
    setPrevPropMode(mode);
    setControlledOverride(null);
  }
  const storedMode = useSyncExternalStore(subscribeThemeStore, readStoredTheme, () => null);
  const osDark = useSyncExternalStore(
    subscribeSystemColorScheme,
    readSystemPrefersDark,
    () => false,
  );

  const activeMode: ThemeMode = isControlled
    ? (controlledOverride ?? mode)
    : (storedMode ?? 'system');

  const resolvedMode: ResolvedThemeMode =
    activeMode === 'system' ? (osDark ? 'dark' : 'light') : activeMode;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset['theme'] = activeMode;
    }
  }, [activeMode]);

  const setMode = useCallback(
    (nextMode: ThemeMode) => {
      if (isControlled) {
        setControlledOverride(nextMode);
        return;
      }
      writeStoredTheme(nextMode);
      for (const listener of themeListeners) {
        listener();
      }
    },
    [isControlled],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: activeMode,
      resolvedMode,
      setMode,
    }),
    [activeMode, resolvedMode, setMode],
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
    if (event.key === null || event.key === STORAGE_KEY) {
      inMemoryTheme = null;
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
    return isThemeMode(stored) ? stored : inMemoryTheme;
  } catch {
    return inMemoryTheme;
  }
}

function writeStoredTheme(mode: ThemeMode): void {
  if (typeof window === 'undefined') {
    inMemoryTheme = mode;
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
    inMemoryTheme = null;
  } catch {
    // Storage unavailable (restricted context); inMemoryTheme holds the selection.
    inMemoryTheme = mode;
  }
}

function subscribeSystemColorScheme(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  query.addEventListener('change', listener);
  return () => {
    query.removeEventListener('change', listener);
  };
}

function readSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}
