import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ErrorState } from '../components/ErrorState'
import { api } from '../lib/api'
import { useI18n } from '../lib/useI18n'

type Health = { status: string; db: string }

// Placeholder until F6 (server-driven homepage blocks). Shows that the API wiring works.
export function HomePage() {
  const { t } = useI18n()
  const health = useQuery({ queryKey: ['health'], queryFn: () => api<Health>('/api/health') })

  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">KeyBay</h1>
      {health.isPending && <p className="text-muted">{t('home.checking')}</p>}
      {health.isError && (
        <ErrorState error={health.error} onRetry={() => void health.refetch()} retrying={health.isFetching} />
      )}
      {health.isSuccess && (
        <p className="text-muted">
          API: <span className="text-success">{health.data.status} (db {health.data.db})</span>
        </p>
      )}
      <Link to="/store" className="btn-outline">{t('product.browse')}</Link>
    </section>
  )
}
