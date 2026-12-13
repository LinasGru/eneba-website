import { ApiError } from '../lib/api'
import { useI18n } from '../lib/useI18n'

type Props = {
  error: unknown
  onRetry?: () => void
  retrying?: boolean
}

/** Friendly error box for failed queries. Unreachable API gets a "waking up" hint (Render free tier sleeps). */
export function ErrorState({ error, onRetry, retrying = false }: Props) {
  const { t } = useI18n()
  const unavailable = !(error instanceof ApiError) || error.isUnavailable
  const title = unavailable ? t('error.unavailable') : t('error.generic')
  // Server messages are English; shown only for non-availability errors.
  const hint = unavailable ? t('error.unavailableHint') : error instanceof Error ? error.message : t('error.unexpected')

  return (
    <div role="alert" className="border-l-4 border-danger bg-surface p-5">
      <p className="font-semibold text-danger">{title}</p>
      <p className="mt-1 text-sm text-muted">{hint}</p>
      {error instanceof ApiError && error.code === 'config_error' && (
        <p className="mt-1 text-xs text-muted">{error.message}</p>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={retrying} className="btn-primary mt-4 px-5 py-2 text-sm">
          {retrying ? t('error.retrying') : t('error.retry')}
        </button>
      )}
    </div>
  )
}
