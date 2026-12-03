import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { enMessages } from './en';
import { esMessages, type TranslationKey } from './es';
import type { SupportedLocale, TranslationVars } from './types';

export type { SupportedLocale, TranslationKey, TranslationVars };

export const LOCALE_STORAGE_KEY = 'draftmaster.locale';
export const DEFAULT_LOCALE: SupportedLocale = 'es';

const DICTIONARIES: Record<SupportedLocale, Record<TranslationKey, string>> = {
  es: esMessages,
  en: enMessages,
};

export function normalizeLocale(raw: unknown): SupportedLocale {
  return raw === 'en' ? 'en' : 'es';
}

export function readStoredLocale(): SupportedLocale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  try {
    return normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return DEFAULT_LOCALE;
  }
}

export function writeStoredLocale(locale: SupportedLocale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // noop
  }
}

export function translate(
  locale: SupportedLocale,
  key: TranslationKey,
  vars?: TranslationVars
): string {
  const dict = DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
  const template = dict[key] ?? DICTIONARIES[DEFAULT_LOCALE][key] ?? key;
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_m, k) =>
    vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : `{${k}}`
  );
}

interface LanguageContextValue {
  locale: SupportedLocale;
  setLocale: (next: SupportedLocale) => void;
  t: (key: TranslationKey, vars?: TranslationVars) => string;
}

const defaultContext: LanguageContextValue = {
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  t: (key, vars) => translate(DEFAULT_LOCALE, key, vars),
};

const LanguageContext = createContext<LanguageContextValue>(defaultContext);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>(() => readStoredLocale());

  const setLocale = useCallback((next: SupportedLocale) => {
    const normalized = normalizeLocale(next);
    setLocaleState(normalized);
    writeStoredLocale(normalized);
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key, vars) => translate(locale, key, vars),
    }),
    [locale, setLocale]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useTranslation(): LanguageContextValue {
  return useContext(LanguageContext);
}
