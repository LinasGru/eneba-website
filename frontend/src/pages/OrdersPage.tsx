import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ErrorState } from '../components/ErrorState'
import { OrderStatusBadge } from '../components/OrderStatusBadge'
import { ordersQuery } from '../lib/orders'
import { useI18n } from '../lib/useI18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'

/** /orders (login required) — order history, newest first. */
export function OrdersPage() {
  const { t, money, date } = useI18n()
  useDocumentTitle(t('orders.title'))
  const orders = useQuery(ordersQuery())

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-extrabold">{t('orders.title')}</h1>

      {orders.isPending && <div className="h-40 animate-pulse bg-surface" />}
      {orders.isError && <ErrorState error={orders.error} onRetry={() => void orders.refetch()} retrying={orders.isFetching} />}

      {orders.isSuccess && orders.data.length === 0 && (
        <div className="bg-surface p-8 text-center">
          <p className="text-muted">{t('orders.empty')}</p>
          <Link to="/store" className="btn-outline mt-4">{t('product.browse')}</Link>
        </div>
      )}

      {orders.isSuccess && orders.data.length > 0 && (
        <ul className="space-y-2">
          {orders.data.map((o) => (
            <li key={o.id}>
              <Link to={`/orders/${o.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-surface px-5 py-4 hover:bg-surface-2">
                <div className="min-w-48 flex-1">
                  <p className="font-bold">
                    {t('orders.number', { id: o.id })} · {o.first_title}
                    {o.line_count > 1 && <span className="text-muted"> {t('orders.more', { n: o.line_count - 1 })}</span>}
                  </p>
                  <p className="text-sm text-muted">{date(o.created_at)} · {t('orders.keys', { n: o.key_count })}</p>
                </div>
                <OrderStatusBadge status={o.status} />
                <p className="w-24 text-right text-xl font-extrabold">{money(o.total_cents)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
