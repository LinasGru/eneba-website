import { useI18n } from '../lib/useI18n'
import type { OrderStatus } from '../lib/types'

const STYLE: Record<OrderStatus, string> = {
  pending: 'bg-accent text-accent-ink',
  paid: 'bg-lime text-accent-ink',
  failed: 'bg-danger text-white',
  expired: 'bg-surface-2 text-muted',
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useI18n()
  return <span className={`px-2.5 py-1 text-xs font-extrabold uppercase ${STYLE[status]}`}>{t(`orderStatus.${status}`)}</span>
}
