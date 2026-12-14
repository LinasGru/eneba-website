import { Link, Outlet, useLocation } from 'react-router'
import { useI18n } from '../lib/useI18n'
import { AccountMenu } from './AccountMenu'
import { CartLink } from './CartLink'
import { CategoriesMenu } from './CategoriesMenu'
import { LanguageSelect } from './LanguageSelect'
import { SearchBox } from './SearchBox'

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
          <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
            <Link to="/" aria-label="KeyBay home" className="shrink-0 text-3xl font-extrabold tracking-tight select-none">
              key<span className="text-accent">bay</span>
            </Link>

            <SearchBox />

            <div className="ml-auto flex items-center gap-5 md:ml-0">
              <LanguageSelect />
              <AccountMenu />
              <CartLink />
            </div>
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
