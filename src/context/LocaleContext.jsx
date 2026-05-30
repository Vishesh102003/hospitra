import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import en from '../i18n/locales/en';
import hi from '../i18n/locales/hi';
import kn from '../i18n/locales/kn';

// Lightweight, dependency-free i18n. Mirrors the react-i18next call shape
// (useTranslation() → { t, locale, setLocale, locales }) so call sites won't
// change if we later swap in react-i18next.
//
// HI/KN are gated behind the LOCALE_HI_BETA / LOCALE_KN_BETA feature flags
// (read from the public /flags endpoint). English is always available and is
// the default + fallback for any missing key.
const DICTS = { en, hi, kn };
const LOCALE_META = {
  en: { name: 'English', flag: null },
  hi: { name: 'हिन्दी', flag: 'LOCALE_HI_BETA', beta: true },
  kn: { name: 'ಕನ್ನಡ', flag: 'LOCALE_KN_BETA', beta: true },
};
const KEY = 'hospitra_locale';

const LocaleContext = createContext(null);

export function LocaleProvider({ children }) {
  const [available, setAvailable] = useState(['en']);
  const [locale, setLocaleState] = useState(() => {
    try { return window.localStorage.getItem(KEY) || 'en'; } catch { return 'en'; }
  });

  useEffect(() => {
    let cancelled = false;
    api.getPublicFlags()
      .then((flags) => {
        if (cancelled) return;
        const avail = ['en'];
        if (flags?.LOCALE_HI_BETA) avail.push('hi');
        if (flags?.LOCALE_KN_BETA) avail.push('kn');
        setAvailable(avail);
        // If a previously-chosen beta locale is no longer enabled, fall back.
        setLocaleState((cur) => (avail.includes(cur) ? cur : 'en'));
      })
      .catch(() => { /* default to English-only */ });
    return () => { cancelled = true; };
  }, []);

  const setLocale = (next) => {
    if (!available.includes(next)) return;
    try { window.localStorage.setItem(KEY, next); } catch { /* ignore */ }
    setLocaleState(next);
  };

  const value = useMemo(() => {
    const dict = DICTS[locale] || en;
    const t = (key, fallback) => (dict[key] ?? en[key] ?? fallback ?? key);
    return {
      locale,
      setLocale,
      t,
      locales: available.map((code) => ({
        code,
        name: LOCALE_META[code]?.name || code,
        beta: Boolean(LOCALE_META[code]?.beta),
      })),
    };
  }, [locale, available]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useTranslation() {
  return (
    useContext(LocaleContext) || {
      locale: 'en',
      setLocale: () => {},
      t: (key, fallback) => fallback ?? key,
      locales: [{ code: 'en', name: 'English', beta: false }],
    }
  );
}
