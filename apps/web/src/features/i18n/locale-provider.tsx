import { resolveLocale } from '@starter/i18n';
import type { Locale } from '@starter/i18n';
import { createStore, useSelector } from '@tanstack/react-store';
import { createContext, use } from 'react';
import type { ReactNode } from 'react';

export const localeStore = createStore(
  {
    locale: 'en',
  },
  ({ setState }) => ({
    setLocale: (next: Locale) => {
      const resolved = resolveLocale(next);
      setState((prev) => ({
        ...prev,
        locale: resolved,
      }));
    },
  }),
);

export function setActiveLocale(next: Locale): void {
  localeStore.actions.setLocale(next);
}

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const rawLocale = useSelector(localeStore, (state) => state.locale);
  const locale = resolveLocale(rawLocale);

  function setLocale(next: Locale) {
    localeStore.actions.setLocale(next);
  }

  return <LocaleContext value={{ locale, setLocale }}>{children}</LocaleContext>;
}

export function useLocale(): LocaleContextValue {
  const ctx = use(LocaleContext);
  const rawLocale = useSelector(localeStore, (state) => state.locale);
  if (ctx) {
    return ctx;
  }
  return {
    locale: resolveLocale(rawLocale),
    setLocale: (next) => {
      localeStore.actions.setLocale(next);
    },
  };
}
