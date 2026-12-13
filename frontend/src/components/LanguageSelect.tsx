import { useEffect } from 'react'
import { LANGS, type Lang } from '../lib/i18n'
import { useI18n } from '../lib/useI18n'
import { useLangStore } from '../stores/langStore'

/** English / Lietuvių switcher. Also keeps <html lang> in sync for screen readers. */
export function LanguageSelect() {
  const { lang, t } = useI18n()
  const setLang = useLangStore((s) => s.setLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  return (
    <label className="flex shrink-0 items-center gap-2 font-semibold">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9Z" />
      </svg>
      <span className="sr-only">{t('header.language')}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="cursor-pointer bg-transparent focus:outline-none [&>option]:bg-surface"
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  )
}
