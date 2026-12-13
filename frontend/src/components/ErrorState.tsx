import { ApiError } from '../lib/api'

type Props = {
  error: unknown
  onRetry?: () => void
  retrying?: boolean
}

/** Friendly error box for failed queries. Unreachable API gets a "waking up" hint (Render free tier sleeps). */
export function ErrorState({ error, onRetry, retrying = false }: Props) {
  const unavailable = !(error instanceof ApiError) || error.isUnavailable
  const title = unavailable ? 'API unavailable' : 'Something went wrong'
  const hint = unavailable
    ? 'The server may be waking up. Please retry in a minute.'
    : error instanceof Error
      ? error.message
      : 'Unexpected error.'

  return (
    <div role="alert" className="rounded-lg border border-danger/40 bg-danger/10 p-4">
      <p className="font-semibold text-danger">{title}</p>
      <p className="mt-1 text-sm text-muted">{hint}</p>
      {error instanceof ApiError && error.code === 'config_error' && (
        <p className="mt-1 text-xs text-muted">{error.message}</p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="mt-3 rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink disabled:opacity-60"
        >
          {retrying ? 'Retrying…' : 'Retry'}
        </button>
      )}
    </div>
  )
}
