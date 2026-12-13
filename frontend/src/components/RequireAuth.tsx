import { Navigate, Outlet, useLocation } from 'react-router'
import { useIsLoggedIn } from '../stores/authStore'

/**
 * Route guard for /checkout and /orders: logged-out users go to /login?next=<this page>.
 * UX only — the API itself answers 401 without a valid token.
 */
export function RequireAuth() {
  const loggedIn = useIsLoggedIn()
  const { pathname, search } = useLocation()

  if (!loggedIn) {
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
  }
  return <Outlet />
}
