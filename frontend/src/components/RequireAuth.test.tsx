import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { safeNext, tokenExpiresAt } from '../lib/auth'
import { useAuthStore } from '../stores/authStore'
import { RequireAuth } from './RequireAuth'

/** A fake JWT with the given exp (seconds). Signature is irrelevant on the client. */
const jwt = (exp: number) => `x.${btoa(JSON.stringify({ exp })).replace(/=+$/, '')}.sig`
const user = { id: 1, email: 'a@example.com', created_at: '2026-01-01T00:00:00Z' }

function LoginProbe() {
  const { pathname, search } = useLocation()
  return <p>login page {pathname + search}</p>
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { element: <RequireAuth />, children: [{ path: '/orders', element: <p>orders page</p> }] },
      { path: '/login', element: <LoginProbe /> },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
}

afterEach(() => {
  cleanup()
  useAuthStore.getState().logout()
})

describe('RequireAuth', () => {
  it('sends logged-out users to /login with the page to come back to', () => {
    renderAt('/orders?page=2')
    expect(screen.getByText('login page /login?next=%2Forders%3Fpage%3D2')).toBeTruthy()
  })

  it('renders the page for a logged-in user', () => {
    useAuthStore.getState().setSession({ token: jwt(Date.now() / 1000 + 3600), user })
    renderAt('/orders')
    expect(screen.getByText('orders page')).toBeTruthy()
  })

  it('treats an expired token as logged out', () => {
    useAuthStore.getState().setSession({ token: jwt(Date.now() / 1000 - 1), user })
    renderAt('/orders')
    expect(screen.getByText(/^login page/)).toBeTruthy()
  })
})

describe('auth helpers', () => {
  it('reads exp from the token', () => {
    expect(tokenExpiresAt(jwt(1_800_000_000))).toBe(1_800_000_000_000)
    expect(tokenExpiresAt('garbage')).toBe(0)
  })

  it('only allows same-site redirects after login', () => {
    expect(safeNext('/orders/5')).toBe('/orders/5')
    expect(safeNext('//evil.example')).toBe('/')
    expect(safeNext('https://evil.example')).toBe('/')
    expect(safeNext(null)).toBe('/')
  })
})
