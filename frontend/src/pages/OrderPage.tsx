import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ErrorState } from '../components/ErrorState'
import { OrderStatusBadge } from '../components/OrderStatusBadge'
import { ApiError } from '../lib/api'
import { orderQuery, payOrder, refreshStock } from '../lib/orders'
import { queryClient } from '../lib/queryClient'
import type { Order } from '../lib/types'
import { useI18n } from '../lib/useI18n'
import { useCartStore } from '../stores/cartStore'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const TEST_CARDS = [
  { number: '4242 4242 4242 4242', key: 'pay.cardSuccess' },
  { number: '4000 0000 0000 0002', key: 'pay.cardDeclined' },
] as const

/**
 * /orders/:id (login required)
 * pending -> countdown + card form; paid -> delivered keys; failed/expired -> explanation + "buy again".
 */
export function OrderPage() {
  const { t, money, date, regionLabel } = useI18n()
  const id = Number(useParams().id)
  const order = useQuery({ ...orderQuery(id), enabled: Number.isInteger(id) && id > 0 })
  useDocumentTitle(Number.isInteger(id) ? t('orders.number', { id }) : null)

  if (order.isPending) return <div className="mx-auto h-96 max-w-3xl animate-pulse bg-surface" />
  if (order.isError) {
    const status = order.error instanceof ApiError ? order.error.status : 0
    if (status === 404 || status === 403) {
      return (
        <section className="py-16 text-center">
          <h1 className="text-3xl font-extrabold">{t('order.notFound')}</h1>
          <Link to="/orders" className="btn-outline mt-6">{t('orders.title')}</Link>
        </section>
      )
    }
    return <ErrorState error={order.error} onRetry={() => void order.refetch()} retrying={order.isFetching} />
  }

  const o = order.data

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-extrabold">{t('orders.number', { id: o.id })}</h1>
        <OrderStatusBadge status={o.status} />
        <span className="text-sm text-muted">{date(o.created_at)}</span>
      </div>

      {o.status === 'pending' && <PaymentPanel order={o} receivedAt={order.dataUpdatedAt} />}
      {o.status === 'paid' && <p className="border-l-4 border-lime bg-surface p-4">{t('order.paidNote')}</p>}
      {o.status === 'failed' && <ClosedNotice order={o} text={t('order.failedNote')} />}
      {o.status === 'expired' && <ClosedNotice order={o} text={t('order.expiredNote')} />}

      <ul className="space-y-2">
        {o.items.map((item) => (
          <li key={item.offer_id} className="space-y-3 bg-surface p-4">
            <div className="flex flex-wrap items-center gap-4">
              <img src={item.image_url} alt="" className="h-20 w-15 shrink-0 object-cover" />
              <div className="min-w-48 flex-1">
                <Link to={`/product/${item.slug}`} className="font-bold hover:text-accent">{item.title}</Link>
                <p className="text-xs font-bold tracking-wide text-teal uppercase">{item.platform} · {regionLabel(item.region)}</p>
                <p className="text-sm text-muted">{t('cart.seller', { name: item.seller_name })}</p>
              </div>
              <p className="text-muted">{item.quantity} × {money(item.unit_price_cents)}</p>
              <p className="w-24 text-right text-xl font-extrabold">{money(item.unit_price_cents * item.quantity)}</p>
            </div>
            {item.keys.length > 0 && (
              <ul className="space-y-1.5">
                {item.keys.map((code) => <KeyRow key={code} code={code} />)}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <div className="flex items-baseline justify-between bg-surface px-5 py-4">
        <span className="text-muted">{t('order.total')}</span>
        <span className="text-3xl font-extrabold">{money(o.total_cents)}</span>
      </div>
    </div>
  )
}

/** Countdown + simulated card form. The deadline uses the server's remaining seconds, not the client clock. */
function PaymentPanel({ order, receivedAt }: { order: Order; receivedAt: number }) {
  const { t } = useI18n()
  const [card, setCard] = useState('')
  const deadline = receivedAt + (order.expires_in_seconds ?? 0) * 1000
  const secondsLeft = useSecondsUntil(deadline)

  const pay = useMutation({
    mutationFn: () => payOrder(order.id, card),
    onSuccess: (paid) => {
      queryClient.setQueryData(['orders', order.id], paid)
      void queryClient.invalidateQueries({ queryKey: ['orders'], exact: true })
      refreshStock()
    },
    onError: (error) => {
      // Declined (402) or expired (409): the order changed on the server -> show its new state.
      if (error instanceof ApiError && (error.status === 402 || error.status === 409)) {
        void queryClient.invalidateQueries({ queryKey: ['orders'] })
        refreshStock()
      }
    },
  })

  // Time is up: ask the server, which then reports the order as expired.
  useEffect(() => {
    if (secondsLeft === 0) void queryClient.invalidateQueries({ queryKey: ['orders', order.id] })
  }, [secondsLeft, order.id])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!pay.isPending) pay.mutate()
  }

  const error = pay.error instanceof ApiError ? pay.error : null
  const mm = Math.floor(secondsLeft / 60)
  const ss = String(secondsLeft % 60).padStart(2, '0')

  return (
    <section className="space-y-5 bg-surface p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-extrabold">{t('pay.title')}</h2>
        <p className={`font-bold ${secondsLeft < 60 ? 'text-danger' : 'text-accent'}`} role="timer" aria-live="off">
          {t('pay.reservedFor', { time: `${mm}:${ss}` })}
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">{t('pay.cardNumber')}</span>
          <input
            className="input font-mono tracking-wider"
            inputMode="numeric"
            autoComplete="off" // demo: never let the browser offer a real saved card
            placeholder="4242 4242 4242 4242"
            value={card}
            onChange={(e) => setCard(e.target.value)}
            maxLength={23}
            required
            aria-invalid={error?.status === 422 ? true : undefined}
          />
        </label>

        <div className="flex flex-wrap gap-2 text-sm">
          <span className="text-muted">{t('pay.testCards')}</span>
          {TEST_CARDS.map((c) => (
            <button key={c.number} type="button" onClick={() => setCard(c.number)} className="border border-line px-2 py-0.5 font-mono hover:border-accent">
              {c.number} <span className="font-sans text-muted">({t(c.key)})</span>
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="border-l-4 border-danger bg-danger/10 p-3 text-sm">
            {error.status === 402 ? t('pay.declined') : error.status === 409 ? t('order.expiredNote') : error.status === 422 ? t('pay.badCard') : error.message}
          </p>
        )}

        <button type="submit" disabled={pay.isPending || secondsLeft === 0} className="btn-primary w-full py-4 text-lg">
          {pay.isPending ? t('pay.paying') : t('pay.submit')}
        </button>
        <p className="text-center text-xs text-muted">{t('pay.demoNote')}</p>
      </form>
    </section>
  )
}

function useSecondsUntil(deadline: number): number {
  const left = () => Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
  const [seconds, setSeconds] = useState(left)
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 1000)
    return () => clearInterval(timer)
  }, [deadline])
  return seconds
}

/** Failed / expired order: explain, and offer to put the same items back in the cart. */
function ClosedNotice({ order, text }: { order: Order; text: string }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const add = useCartStore((s) => s.add)

  const buyAgain = () => {
    for (const i of order.items) {
      add({ offerId: i.offer_id, slug: i.slug, title: i.title, imageUrl: i.image_url, platform: i.platform, region: i.region, sellerName: i.seller_name, priceCents: i.unit_price_cents }, i.quantity)
    }
    navigate('/cart')
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-l-4 border-danger bg-surface p-4">
      <p>{text}</p>
      <button type="button" onClick={buyAgain} className="btn-outline px-4 py-1.5 text-sm">{t('order.buyAgain')}</button>
    </div>
  )
}

function KeyRow({ code }: { code: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <li className="flex items-center justify-between gap-3 bg-field px-4 py-2.5">
      <code className="font-mono text-lg tracking-wider select-all">{code}</code>
      <button
        type="button"
        className="text-sm font-bold text-accent hover:underline"
        onClick={() => void navigator.clipboard?.writeText(code).then(() => setCopied(true))}
      >
        {copied ? t('order.copied') : t('order.copy')}
      </button>
    </li>
  )
}
