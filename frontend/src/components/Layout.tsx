import { Link, Outlet, useLocation } from 'react-router'

const NAV = [
  { to: '/store', label: 'All products' },
  { to: '/store?type=game', label: 'Games' },
  { to: '/store?type=gift_card', label: 'Gift cards' },
  { to: '/store?type=subscription', label: 'Subscriptions' },
  { to: '/store?type=dlc', label: 'DLC' },
  { to: '/store?sort=discount', label: 'Deals' },
]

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
  const current = pathname + search

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20">
        <div className="bg-page">
          <div className="mx-auto flex h-20 max-w-7xl items-center gap-6 px-4">
            <Link to="/" className="shrink-0 text-3xl font-extrabold tracking-tight">
              key<span className="text-accent">bay</span>
            </Link>

            {/* Header search: wired to autocomplete in F5 (Search). */}
            <label className="flex h-12 flex-1 items-center gap-3 border border-white/80 px-4 text-white/70">
              <SearchIcon />
              <input
                type="search"
                disabled
                placeholder="Search games, gift cards and more"
                title="Search arrives in the next update"
                className="w-full bg-transparent text-lg font-semibold placeholder:text-white/60 focus:outline-none disabled:cursor-not-allowed"
              />
            </label>

            <span className="hidden text-sm font-semibold sm:block">English | EUR</span>
          </div>
        </div>

        <nav className="bg-band">
          <div className="mx-auto flex h-12 max-w-7xl items-center gap-1 overflow-x-auto px-4">
            <span className="mr-2 flex items-center gap-2 font-semibold whitespace-nowrap">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
              </svg>
              Categories
            </span>
            {NAV.map((item) => (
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

      <footer className="bg-band py-6 text-center text-sm text-muted">
        KeyBay — demo marketplace. No real keys or payments.
      </footer>
    </div>
  )
}
