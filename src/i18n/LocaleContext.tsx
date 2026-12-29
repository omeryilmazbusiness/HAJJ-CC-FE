import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { TRANSLATIONS, type Locale, type Translations } from './translations';

const LOCALE_STORAGE_KEY = 'hajj360_locale';

interface LocaleContextValue {
  locale: Locale;
  isRtl: boolean;
  t: Translations;
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

function getInitialLocale(fallback: Locale): Locale {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'ar') {
      return saved;
    }
  } catch {
    // Ignore storage restrictions
  }
  return fallback;
}

export function LocaleProvider({ children, fallback = 'en' }: { children: ReactNode; /** Language until the person has chosen one. */ fallback?: Locale }) {
  const [locale, setLocale] = useState<Locale>(() => getInitialLocale(fallback));
  const isRtl = locale === 'ar';
  const t = TRANSLATIONS[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Ignore storage restrictions
    }
  }, [locale, isRtl]);

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, isRtl, t, setLocale }),
    [locale, isRtl, t],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error('useLocale must be used within LocaleProvider');
  }
  return ctx;
}
