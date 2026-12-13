/**
 * Tiny fetch wrapper for the Symfony API.
 *
 * - Prefixes VITE_API_URL, sends/receives JSON.
 * - Attaches "Authorization: Bearer <token>" when a token provider returns one
 *   (the auth store registers itself here later, which avoids a circular import).
 * - Non-2xx responses throw ApiError carrying the status and the server's {error, message}.
 */

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

let getToken: () => string | null = () => null
let onUnauthorized: () => void = () => {}

export function configureAuth(options: { getToken: () => string | null; onUnauthorized: () => void }) {
  getToken = options.getToken
  onUnauthorized = options.onUnauthorized
}

type Options = {
  method?: 'GET' | 'POST'
  body?: unknown
  signal?: AbortSignal
}

export async function api<T>(path: string, { method = 'GET', body, signal }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError(0, 'network_error', 'Cannot reach the server. Please try again.')
  }

  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized()
    const err = (data ?? {}) as { error?: string; message?: string }
    throw new ApiError(response.status, err.error ?? 'error', err.message ?? response.statusText, data)
  }

  return data as T
}
