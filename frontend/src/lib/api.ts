/**
 * Tiny fetch wrapper for the Symfony API.
 *
 * - Prefixes VITE_API_URL, sends/receives JSON.
 * - Attaches "Authorization: Bearer <token>" when a token provider returns one
 *   (the auth store registers itself here later, which avoids a circular import).
 * - Every failure becomes an ApiError, never a crash further down:
 *     status 0   -> network / CORS failure, or VITE_API_URL missing (code "network_error" / "config_error")
 *     status 2xx -> body was not JSON, e.g. an HTML page from the wrong host (code "invalid_response")
 *     status 4xx/5xx -> the server's {error, message}
 */

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/$/, '')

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

  /** True when the API could not be reached at all (worth a "retry later" message). */
  get isUnavailable(): boolean {
    return this.status === 0 || this.status >= 500 || this.code === 'invalid_response'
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
  if (!BASE_URL) {
    // Without it, requests go to the frontend host and get index.html back (Vite env is baked in at build time).
    throw new ApiError(0, 'config_error', 'VITE_API_URL is not configured for this build.')
  }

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
    // fetch rejects (TypeError) on DNS/connection errors and on CORS rejections — the browser hides which.
    throw new ApiError(0, 'network_error', 'Cannot reach the server.')
  }

  let data: unknown = null
  if (response.status !== 204) {
    const isJson = response.headers.get('Content-Type')?.includes('application/json') ?? false
    data = isJson ? await response.json().catch(() => undefined) : undefined
    if (data === undefined) {
      throw new ApiError(response.ok ? 502 : response.status, 'invalid_response', 'The server sent an unexpected response.')
    }
  }

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized()
    const err = (data ?? {}) as { error?: string; message?: string }
    throw new ApiError(response.status, err.error ?? 'error', err.message ?? response.statusText, data)
  }

  return data as T
}
