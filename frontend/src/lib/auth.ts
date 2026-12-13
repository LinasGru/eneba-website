import { api } from './api'

export type User = {
  id: number
  email: string
  created_at: string
}

/** Both register and login answer with the token and the user. */
export type AuthResponse = {
  token: string
  user: User
}

export type Credentials = { email: string; password: string }

export const login = (body: Credentials) => api<AuthResponse>('/api/auth/login', { method: 'POST', body })
export const register = (body: Credentials) => api<AuthResponse>('/api/auth/register', { method: 'POST', body })

/** Expiry (ms since epoch) from the JWT's "exp" claim; 0 if unreadable. Not a security check — the server verifies the signature. */
export function tokenExpiresAt(token: string): number {
  try {
    const payload = token.split('.')[1] ?? ''
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const exp = (JSON.parse(json) as { exp?: unknown }).exp
    return typeof exp === 'number' ? exp * 1000 : 0
  } catch {
    return 0
  }
}

/**
 * Where to go after login: only same-site paths ("/orders"), never "//evil.com" or "https://…",
 * so a crafted ?next= link cannot send the user to another site (open redirect).
 */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}
