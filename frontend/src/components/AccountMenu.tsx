import { Link, useLocation } from 'react-router'
import { useI18n } from '../lib/useI18n'
import { useAuthStore, useIsLoggedIn } from '../stores/authStore'

/** Header: "Log in" when logged out; email + "Log out" when logged in. */
export function AccountMenu() {
  const { t } = useI18n()
  const loggedIn = useIsLoggedIn()
  const email = useAuthStore((s) => s.user?.email)
  const logout = useAuthStore((s) => s.logout)
  const { pathname, search } = useLocation()

  if (!loggedIn) {
    // Come back to the current page after logging in (not when already on /login or /register).
    const onAuthPage = pathname === '/login' || pathname === '/register'
    const next = onAuthPage ? '' : `?next=${encodeURIComponent(pathname + search)}`
    return (
      <Link to={`/login${next}`} className="flex shrink-0 items-center gap-2 font-semibold hover:text-accent">
        <UserIcon />
        {t('header.login')}
      </Link>
    )
  }

  return (
    <div className="flex shrink-0 items-center gap-3">
      <Link to="/orders" className="flex items-center gap-2 font-semibold hover:text-accent" title={email}>
        <UserIcon />
        <span className="hidden max-w-40 truncate lg:inline">{email}</span>
        <span className="lg:hidden">{t('header.orders')}</span>
      </Link>
      <button type="button" onClick={logout} className="text-sm text-muted hover:text-accent">
        {t('header.logout')}
      </button>
    </div>
  )
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
    </svg>
  )
}
