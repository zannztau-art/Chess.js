import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_LANGUAGE,
  formatText,
  getTranslation,
  isValidLanguage,
  LANGUAGE_STORAGE_KEY,
  type LanguageCode,
  type TranslationDict,
} from '../lib/i18n';

interface LanguageContextValue {
  lang: LanguageCode;
  setLang: (next: LanguageCode) => void;
  dict: TranslationDict;
  t: (key: keyof TranslationDict, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function loadInitialLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isValidLanguage(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_LANGUAGE;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(loadInitialLanguage);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: LanguageCode) => {
    if (isValidLanguage(next)) {
      setLangState(next);
    }
  }, []);

  const dict = useMemo(() => getTranslation(lang), [lang]);

  const t = useCallback(
    (key: keyof TranslationDict, vars?: Record<string, string | number>) => {
      return formatText(dict[key], vars);
    },
    [dict]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, setLang, dict, t }),
    [lang, setLang, dict, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider.');
  return ctx;
}
