import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ErrorState } from '../components/ErrorState'
import { ApiError } from '../lib/api'
import { productQuery } from '../lib/catalog'
import { discountPercent } from '../lib/format'
import type { Offer, ProductDetail } from '../lib/types'
import { useI18n } from '../lib/useI18n'
import { MAX_QUANTITY, useCartStore } from '../stores/cartStore'
import { useDocumentTitle } from '../lib/useDocumentTitle'

/** /product/:slug — cover + details, best price box, and every seller's offer (cheapest first). */
export function ProductPage() {
  const { slug = '' } = useParams()
  const { t, money, number, date, typeLabel, regionLabel } = useI18n()
  const product = useQuery(productQuery(slug))
  useDocumentTitle(product.data?.title)

  if (product.isPending) {
    return (
      <div className="grid animate-pulse gap-8 lg:grid-cols-[300px_1fr_340px]">
        <div className="aspect-[3/4] bg-surface" />
        <div className="space-y-4">
          <div className="h-10 w-3/4 bg-surface" />
          <div className="h-6 w-1/3 bg-surface" />
        </div>
        <div className="h-64 bg-surface" />
      </div>
    )
  }

  if (product.isError) {
    if (product.error instanceof ApiError && product.error.status === 404) {
      return (
        <section className="py-16 text-center">
          <h1 className="text-3xl font-extrabold">{t('product.notFound')}</h1>
          <Link to="/store" className="btn-outline mt-6">{t('product.browse')}</Link>
        </section>
      )
    }
    return <ErrorState error={product.error} onRetry={() => void product.refetch()} retrying={product.isFetching} />
  }

  const p = product.data
  const best = p.offers.find((o) => o.in_stock > 0) ?? null
  const discount = discountPercent(p.min_price_cents, p.msrp_cents)
  const details: [string, string][] = [
    [t('product.platform'), p.platform],
    [t('product.type'), typeLabel(p.type)],
    ...(p.genre ? [[t('product.genre'), p.genre] as [string, string]] : []),
    ...(p.release_date ? [[t('product.released'), date(p.release_date)] as [string, string]] : []),
  ]

  return (
    <div className="space-y-10">
      <nav className="text-sm text-muted">
        <Link to="/store" className="hover:text-white">{t('product.store')}</Link>
        <span className="mx-2">›</span>
        <Link to={`/store?type=${p.type}`} className="hover:text-white">{typeLabel(p.type)}</Link>
        <span className="mx-2">›</span>
        <Link to={`/store?platform=${encodeURIComponent(p.platform)}`} className="hover:text-white">{p.platform}</Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[300px_1fr_340px]">
        <div className="relative aspect-[3/4] self-start overflow-hidden bg-surface">
          <img src={p.image_url} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-black/60 py-1.5 text-center text-sm font-bold">{p.platform}</div>
        </div>

        <div className="space-y-5">
          <h1 className="text-3xl leading-tight font-extrabold">{p.title}</h1>
          <p className="text-lg font-bold tracking-wide text-teal uppercase">{regionLabel(p.region)}</p>
          <dl className="grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            {details.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-prose leading-relaxed text-muted">{p.description}</p>
        </div>

        {/* Best price box */}
        <aside className="h-fit space-y-4 bg-surface p-6 lg:sticky lg:top-36">
          {best ? (
            <>
              <p className="text-sm text-muted">
                {t('product.bestOffer')} <span className="font-bold text-white">{best.seller.name}</span>
              </p>
              <div>
                {discount !== null && (
                  <p className="text-sm text-muted">
                    <span className="line-through">{money(p.msrp_cents)}</span>{' '}
                    <span className="font-bold text-lime">-{discount}%</span>
                  </p>
                )}
                <p className="text-4xl font-extrabold">{money(best.price_cents)}</p>
              </div>
              <AddToCartButton product={p} offer={best} big />
              <ul className="space-y-1 text-sm text-muted">
                <li>✓ {t('product.instant')}</li>
                <li>✓ {t('product.sellerStock', { n: best.in_stock })}</li>
              </ul>
            </>
          ) : (
            <p className="text-lg font-bold text-muted">{t('product.allOut')}</p>
          )}
        </aside>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold">
          {t('product.offers')} <span className="text-lg font-semibold text-muted">({p.offers.length})</span>
        </h2>
        <ul className="space-y-2">
          {p.offers.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-surface px-5 py-4">
              <div className="min-w-44 flex-1">
                <p className="font-bold">{o.seller.name}</p>
                <p className="text-sm text-muted">
                  <span className="text-accent">★</span> {o.seller.rating.toFixed(2)} · {t('product.sales', { n: number(o.seller.sales_count) })}
                </p>
              </div>
              <p className={`text-sm font-semibold ${o.in_stock > 0 ? 'text-lime' : 'text-muted'}`}>
                {o.in_stock > 0 ? t('product.inStock', { n: o.in_stock }) : t('product.outOfStock')}
              </p>
              <p className="w-28 text-right text-2xl font-extrabold">{money(o.price_cents)}</p>
              <AddToCartButton product={p} offer={o} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/** Adds one key of this offer to the cart; shows "Added ✓" briefly, or a link to the full cart. */
function AddToCartButton({ product, offer, big = false }: { product: ProductDetail; offer: Offer; big?: boolean }) {
  const { t, money } = useI18n()
  const add = useCartStore((s) => s.add)
  const inCart = useCartStore((s) => s.lines.find((l) => l.offerId === offer.id)?.quantity ?? 0)
  const [state, setState] = useState<'idle' | 'added' | 'full'>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [state])

  // Cannot add more than the seller has (or than the per-offer limit).
  const limitReached = inCart >= Math.min(offer.in_stock, MAX_QUANTITY)

  const onClick = () => {
    const ok = add({
      offerId: offer.id,
      slug: product.slug,
      title: product.title,
      imageUrl: product.image_url,
      platform: product.platform,
      region: product.region,
      sellerName: offer.seller.name,
      priceCents: offer.price_cents,
    })
    setState(ok ? 'added' : 'full')
  }

  return (
    <div className={big ? 'space-y-2' : 'flex flex-col items-end gap-1'}>
      <button
        type="button"
        onClick={onClick}
        disabled={offer.in_stock === 0 || limitReached}
        className={`btn-primary ${big ? 'w-full py-4 text-lg' : 'px-5 py-2.5 text-sm'}`}
        aria-label={t('product.addToCartLabel', { seller: offer.seller.name, price: money(offer.price_cents) })}
      >
        {state === 'added' ? t('cart.added') : t('product.addToCart')}
      </button>
      {state === 'full' && <p role="status" className="text-sm text-danger">{t('cart.full')}</p>}
      {inCart > 0 && (
        <Link to="/cart" className="text-sm font-semibold text-accent hover:underline">
          {t('cart.inCart', { n: inCart })}
        </Link>
      )}
    </div>
  )
}
