import { useTranslation } from '../../context/LocaleContext';

// Renders only when more than one locale is live (i.e. a LOCALE_*_BETA flag is
// on). With English-only — the default — it renders nothing, so the surface is
// built but dark until ops flips a beta locale.
export default function LanguageSwitcher({ className = '' }) {
  const { locale, setLocale, locales, t } = useTranslation();
  if (locales.length <= 1) return null;

  return (
    <label className={`inline-flex items-center gap-2 text-xs ${className}`}>
      <span className="text-white/70">{t('language.label', 'Language')}</span>
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value)}
        className="rounded-md bg-white/10 border border-white/20 px-2 py-1 text-white outline-none focus:border-white/40"
      >
        {locales.map((l) => (
          <option key={l.code} value={l.code} className="text-slate-900">
            {l.name}{l.beta ? ` · ${t('language.beta', 'beta')}` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
