import { Link, NavLink, Outlet, useLocation } from 'react-router'

const NAV = [
  { to: '/store', label: 'All products' },
  { to: '/store?type=game', label: 'Games' },
  { to: '/store?type=gift_card', label: 'Gift cards' },
  { to: '/store?type=subscription', label: 'Subscriptions' },
  { to: '/store?type=dlc', label: 'DLC' },
]

export function Layout() {
  const { pathname, search } = useLocation()
  const current = pathname + search

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
          <Link to="/" className="text-xl font-extrabold tracking-tight">
            Key<span className="text-accent">Bay</span>
          </Link>
          {/* Search box arrives in F5; cart and account in F7/F8. */}
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 text-sm">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={() =>
                `whitespace-nowrap rounded-md px-3 py-1.5 font-semibold ${
                  current === item.to ? 'bg-surface-2 text-accent' : 'text-muted hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-border py-6 text-center text-sm text-muted">
        KeyBay — demo marketplace. No real keys or payments.
      </footer>
    </div>
  )
}
