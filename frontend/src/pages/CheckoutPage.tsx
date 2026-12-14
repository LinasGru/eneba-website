import { useMutation } from '@tanstack/react-query'
import { Link, Navigate, useNavigate } from 'react-router'
import { ApiError } from '../lib/api'
import { createOrder, refreshStock } from '../lib/orders'
import { queryClient } from '../lib/queryClient'
import { useI18n } from '../lib/useI18n'
import { cartSubtotal, useCartStore } from '../stores/cartStore'
import { useDocumentTitle } from '../lib/useDocumentTitle'

type OutOfStock = { offer_id: number; available: number }

/**
 * /checkout (login required) — step 1: reserve the keys.
 * POST /api/orders with offer ids + quantities only; on success the cart is emptied and
 * the user continues on /orders/:id, which holds the 15-minute countdown and the payment form.
 */
export function CheckoutPage() {
  const { t, money } = useI18n()
  useDocumentTitle(t('checkout.title'))
  const navigate = useNavigate()
  const lines = useCartStore((s) => s.lines)
  const { clear, setQuantity, remove } = useCartStore.getState()

  const reserve = useMutation({
    mutationFn: () => createOrder(lines.map((l) => ({ offer_id: l.offerId, quantity: l.quantity }))),
    onSuccess: (order) => {
      clear()
      queryClient.setQueryData(['orders', order.id], order)
      void queryClient.invalidateQueries({ queryKey: ['orders'], exact: true })
      refreshStock()
      navigate(`/orders/${order.id}`, { replace: true })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'out_of_stock') refreshStock()
    },
  })

  if (lines.length === 0 && !reserve.isSuccess) return <Navigate to="/cart" replace />

  const error = reserve.error instanceof ApiError ? reserve.error : null
  const outOfStock = error?.code === 'out_of_stock' ? (error.details as OutOfStock) : null
  const problemLine = outOfStock ? lines.find((l) => l.offerId === outOfStock.offer_id) : undefined

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-extrabold">{t('checkout.title')}</h1>

      <ul className="divide-y divide-border bg-surface">
        {lines.map((l) => (
          <li key={l.offerId} className="flex items-center justify-between gap-4 px-5 py-3">
            <span>
              <span className="font-semibold">{l.title}</span>{' '}
              <span className="text-muted">× {l.quantity}</span>
            </span>
            <span className="font-bold">{money(l.priceCents * l.quantity)}</span>
          </li>
        ))}
        <li className="flex items-center justify-between px-5 py-4">
          <span className="text-muted">{t('cart.subtotal')}</span>
          <span className="text-2xl font-extrabold">{money(cartSubtotal(lines))}</span>
        </li>
      </ul>

      {reserve.isError && (
        <div role="alert" className="space-y-3 border-l-4 border-danger bg-surface p-4">
          {outOfStock && problemLine ? (
            <>
              <p>{outOfStock.available === 0
                ? t('checkout.soldOut', { title: problemLine.title })
                : t('checkout.onlyLeft', { title: problemLine.title, n: outOfStock.available })}</p>
              <button type="button" className="btn-outline px-4 py-1.5 text-sm" onClick={() => {
                if (outOfStock.available === 0) remove(problemLine.offerId)
                else setQuantity(problemLine.offerId, outOfStock.available)
                reserve.reset()
              }}>
                {outOfStock.available === 0 ? t('checkout.removeItem') : t('checkout.setQuantity', { n: outOfStock.available })}
              </button>
            </>
          ) : error?.code === 'unknown_offer' ? (
            <p>{t('checkout.unknownOffer')}</p>
          ) : (
            <p>{error?.isUnavailable ? t('error.unavailableHint') : (error?.message ?? t('error.generic'))}</p>
          )}
        </div>
      )}

      <div className="space-y-3">
        <button type="button" onClick={() => reserve.mutate()} disabled={reserve.isPending} className="btn-primary w-full py-4 text-lg">
          {reserve.isPending ? t('checkout.reserving') : t('checkout.reserve')}
        </button>
        <p className="text-center text-sm text-muted">{t('checkout.reserveNote')}</p>
        <p className="text-center"><Link to="/cart" className="text-sm text-accent hover:underline">{t('checkout.backToCart')}</Link></p>
      </div>
    </div>
  )
}
