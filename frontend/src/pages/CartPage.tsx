import { Link } from 'react-router'
import { useI18n } from '../lib/useI18n'
import { cartSubtotal, MAX_QUANTITY, useCartStore, type CartLine } from '../stores/cartStore'
import { useDocumentTitle } from '../lib/useDocumentTitle'

/** /cart — edit quantities, remove lines, go to checkout. Prices here are a preview only. */
export function CartPage() {
  const { t, money } = useI18n()
  useDocumentTitle(t('cart.title'))
  const lines = useCartStore((s) => s.lines)

  if (lines.length === 0) {
    return (
      <section className="py-16 text-center">
        <h1 className="text-3xl font-extrabold">{t('cart.title')}</h1>
        <p className="mt-3 text-muted">{t('cart.empty')}</p>
        <Link to="/store" className="btn-outline mt-6">{t('product.browse')}</Link>
      </section>
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold">{t('cart.title')}</h1>
        <ul className="space-y-2">
          {lines.map((line) => <CartRow key={line.offerId} line={line} />)}
        </ul>
      </section>

      <aside className="h-fit space-y-4 bg-surface p-6 lg:sticky lg:top-36">
        <div className="flex items-baseline justify-between">
          <span className="text-muted">{t('cart.subtotal')}</span>
          <span className="text-3xl font-extrabold">{money(cartSubtotal(lines))}</span>
        </div>
        <p className="text-sm text-muted">{t('cart.priceNote')}</p>
        <Link to="/checkout" className="btn-primary w-full py-4 text-lg">{t('cart.checkout')}</Link>
      </aside>
    </div>
  )
}

function CartRow({ line }: { line: CartLine }) {
  const { t, money, regionLabel } = useI18n()
  const setQuantity = useCartStore((s) => s.setQuantity)
  const remove = useCartStore((s) => s.remove)

  return (
    <li className="flex flex-wrap items-center gap-4 bg-surface p-4">
      <img src={line.imageUrl} alt="" className="h-20 w-15 shrink-0 object-cover" />
      <div className="min-w-48 flex-1">
        <Link to={`/product/${line.slug}`} className="font-bold hover:text-accent">{line.title}</Link>
        <p className="text-xs font-bold tracking-wide text-teal uppercase">{line.platform} · {regionLabel(line.region)}</p>
        <p className="text-sm text-muted">{t('cart.seller', { name: line.sellerName })}</p>
      </div>

      <div className="flex items-center" role="group" aria-label={t('cart.quantity')}>
        <button type="button" className="size-9 border border-line text-lg hover:border-accent disabled:opacity-40"
          onClick={() => setQuantity(line.offerId, line.quantity - 1)} disabled={line.quantity <= 1} aria-label={t('cart.decrease')}>−</button>
        <span className="w-10 text-center font-bold" aria-live="polite">{line.quantity}</span>
        <button type="button" className="size-9 border border-line text-lg hover:border-accent disabled:opacity-40"
          onClick={() => setQuantity(line.offerId, line.quantity + 1)} disabled={line.quantity >= MAX_QUANTITY} aria-label={t('cart.increase')}>+</button>
      </div>

      <p className="w-24 text-right text-xl font-extrabold">{money(line.priceCents * line.quantity)}</p>
      <button type="button" onClick={() => remove(line.offerId)} className="text-sm text-muted hover:text-danger">
        {t('cart.remove')}
      </button>
    </li>
  )
}
