import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

type Health = { status: string; db: string }

// Placeholder until F6 (server-driven homepage blocks). Shows that the API wiring works.
export function HomePage() {
  const health = useQuery({ queryKey: ['health'], queryFn: () => api<Health>('/api/health') })

  return (
    <section className="space-y-2">
      <h1 className="text-3xl font-bold">KeyBay</h1>
      <p className="text-muted">
        API:{' '}
        {health.isPending
          ? 'checking…'
          : health.isError
            ? <span className="text-danger">{health.error.message}</span>
            : <span className="text-success">{health.data.status} (db {health.data.db})</span>}
      </p>
    </section>
  )
}
