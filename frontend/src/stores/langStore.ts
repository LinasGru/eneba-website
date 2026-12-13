import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Lang } from '../lib/i18n'

type LangState = {
  lang: Lang
  setLang: (lang: Lang) => void
}

/** Selected UI language, remembered in localStorage. */
export const useLangStore = create<LangState>()(
  persist(
    (set) => ({
      lang: 'en',
      setLang: (lang) => set({ lang }),
    }),
    { name: 'keybay-lang' },
  ),
)
