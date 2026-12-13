import { Link, Outlet, useLocation } from 'react-router'
import { useI18n } from '../lib/useI18n'
import { CategoriesMenu } from './CategoriesMenu'
import { LanguageSelect } from './LanguageSelect'

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" strokeLinecap="round" />
    </svg>
  )
}

export function Layout() {
  const { pathname, search } = useLocation()
  const { t } = useI18n()
  const current = pathname + search

  const nav = [
    { to: '/store', label: t('nav.all') },
    { to: '/store?type=game', label: t('type.game') },
    { to: '/store?type=gift_card', label: t('type.gift_card') },
    { to: '/store?type=subscription', label: t('type.subscription') },
    { to: '/store?type=dlc', label: t('type.dlc') },
    { to: '/store?sort=discount', label: t('nav.deals') },
  ]

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20">
        <div className="bg-page">
          <div className="mx-auto flex h-20 max-w-7xl items-center gap-6 px-4">
            {/* Plain text, not a link: the homepage arrives in F6. */}
            <span className="shrink-0 cursor-default text-3xl font-extrabold tracking-tight select-none">
              key<span className="text-accent">bay</span>
            </span>

            {/* Header search: wired to autocomplete in F5 (Search). */}
            <label className="flex h-12 flex-1 items-center gap-3 border border-white/80 px-4 text-white/70">
              <SearchIcon />
              <input
                type="search"
                disabled
                placeholder={t('header.search')}
                className="w-full bg-transparent text-lg font-semibold placeholder:text-white/60 focus:outline-none disabled:cursor-not-allowed"
              />
            </label>

            <LanguageSelect />
          </div>
        </div>

        <nav className="bg-band">
          <div className="mx-auto flex h-12 max-w-7xl items-center gap-1 overflow-x-auto px-4">
            <CategoriesMenu />
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3 py-1 whitespace-nowrap ${current === item.to ? 'text-accent' : 'hover:text-accent'}`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="bg-band py-6 text-center text-sm text-muted">{t('footer.text')}</footer>
    </div>
  )
}
