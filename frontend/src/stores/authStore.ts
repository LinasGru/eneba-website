import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { configureAuth } from '../lib/api'
import { tokenExpiresAt, type AuthResponse, type User } from '../lib/auth'
import { queryClient } from '../lib/queryClient'

type AuthState = {
  token: string | null
  user: User | null
  expiresAt: number // ms since epoch, 0 when logged out
  setSession: (session: AuthResponse) => void
  logout: () => void
}

/**
 * Logged-in user + JWT, remembered in localStorage (see README "Scope & shortcuts").
 * The backend is the real gate: this only decides what the UI shows and what token to send.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      expiresAt: 0,
      setSession: ({ token, user }) => set({ token, user, expiresAt: tokenExpiresAt(token) }),
      logout: () => {
        set({ token: null, user: null, expiresAt: 0 })
        // Drop cached private data (orders, ...) so the next user never sees it.
        queryClient.removeQueries({ queryKey: ['orders'] })
      },
    }),
    { name: 'keybay-auth' },
  ),
)

/** Logged in = has a token that has not expired yet. */
export const useIsLoggedIn = () => useAuthStore((s) => s.token !== null && s.expiresAt > Date.now())

// Let the API client read the token and react to 401 (expired / invalid token -> log out).
configureAuth({
  getToken: () => useAuthStore.getState().token,
  onUnauthorized: () => useAuthStore.getState().logout(),
})
