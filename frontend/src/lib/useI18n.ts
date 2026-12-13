import { useCallback, useMemo } from 'react'
import { useLangStore } from '../stores/langStore'
import { hasKey, LANGS, translate, type MessageKey } from './i18n'

/**
 * Translation + locale-aware formatting for components:
 *   const { t, money, typeLabel } = useI18n()
 *   t('store.results'), money(2999) -> "€29.99" (en) / "29,99 €" (lt)
 */
export function useI18n() {
  const lang = useLangStore((s) => s.lang)
  const locale = LANGS.find((l) => l.code === lang)?.locale ?? 'en-IE'

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang],
  )

  return useMemo(() => {
    const eur = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' })
    // API values (types, regions) are translated when a key exists, otherwise shown as-is.
    const label = (prefix: string, value: string) => {
      const key = `${prefix}.${value}`
      return hasKey(key) ? t(key) : value
    }
    return {
      lang,
      locale,
      t,
      /** Integer cents -> localized EUR string. */
      money: (cents: number) => eur.format(cents / 100),
      number: (n: number) => n.toLocaleString(locale),
      date: (iso: string) => new Date(iso).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' }),
      typeLabel: (type: string) => label('type', type),
      regionLabel: (region: string) => label('region', region),
    }
  }, [lang, locale, t])
}
