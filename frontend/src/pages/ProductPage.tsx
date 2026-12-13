import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { ErrorState } from '../components/ErrorState'
import { ApiError } from '../lib/api'
import { productQuery } from '../lib/catalog'
import { discountPercent, formatEur, TYPE_LABELS } from '../lib/format'
import type { Offer } from '../lib/types'

/** /product/:slug — details, best price box, and every seller's offer (cheapest first). */
export function ProductPage() {
  const { slug = '' } = useParams()
  const product = useQuery(productQuery(slug))

  if (product.isPending) {
    return <div className="h-96 animate-pulse rounded-lg border border-border bg-surface" />
  }

  if (product.isError) {
    if (product.error instanceof ApiError && product.error.status === 404) {
      return (
        <section className="py-16 text-center">
          <h1 className="text-2xl font-bold">Product not found</h1>
          <Link to="/store" className="mt-4 inline-block font-semibold text-accent hover:underline">
            Browse the store
          </Link>
        </section>
      )
    }
    return <ErrorState error={product.error} onRetry={() => void product.refetch()} retrying={product.isFetching} />
  }

  const p = product.data
  const best = p.offers.find((o) => o.in_stock > 0) ?? null
  const discount = discountPercent(p.min_price_cents, p.msrp_cents)

  return (
    <div className="space-y-8">
      <nav className="text-sm text-muted">
        <Link to="/store" className="hover:text-white">Store</Link>
        <span className="mx-2">/</span>
        <Link to={`/store?type=${p.type}`} className="hover:text-white">{TYPE_LABELS[p.type]}</Link>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <img src={p.image_url} alt="" className="aspect-[2/1] w-full rounded-lg border border-border object-cover" />
          <h1 className="text-2xl font-bold sm:text-3xl">{p.title}</h1>
          <dl className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wide">
            {[
              ['Platform', p.platform],
              ['Region', p.region],
              ['Type', TYPE_LABELS[p.type]],
              ...(p.genre ? [['Genre', p.genre]] : []),
              ...(p.release_date ? [['Released', p.release_date]] : []),
            ].map(([k, v]) => (
              <div key={k} className="rounded-md bg-surface-2 px-2 py-1">
                <dt className="inline text-muted">{k}: </dt>
                <dd className="inline">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-prose text-muted">{p.description}</p>
        </div>

        {/* Best price box */}
        <aside className="h-fit space-y-3 rounded-lg border border-border bg-surface p-5 lg:sticky lg:top-20">
          {best ? (
            <>
              <p className="text-sm text-muted">
                Best price from <span className="font-semibold text-white">{best.seller.name}</span>
              </p>
              <div className="flex items-end gap-3">
                <span className="text-3xl font-extrabold">{formatEur(best.price_cents)}</span>
                {discount !== null && (
                  <>
                    <span className="pb-1 text-sm text-muted line-through">{formatEur(p.msrp_cents)}</span>
                    <span className="mb-1 rounded bg-success px-1.5 py-0.5 text-xs font-bold text-page">-{discount}%</span>
                  </>
                )}
              </div>
              <AddToCartButton offer={best} big />
              <p className="text-xs text-muted">Digital key · instant delivery after payment</p>
            </>
          ) : (
            <p className="font-semibold text-muted">Out of stock from every seller.</p>
          )}
        </aside>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">
          Offers <span className="text-base font-normal text-muted">({p.offers.length})</span>
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {p.offers.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-40 flex-1">
                <p className="font-semibold">{o.seller.name}</p>
                <p className="text-xs text-muted">
                  ★ {o.seller.rating.toFixed(2)} · {o.seller.sales_count.toLocaleString('en-IE')} sales
                </p>
              </div>
              <p className={`text-sm ${o.in_stock > 0 ? 'text-success' : 'text-muted'}`}>
                {o.in_stock > 0 ? `${o.in_stock} in stock` : 'Out of stock'}
              </p>
              <p className="w-24 text-right text-lg font-bold">{formatEur(o.price_cents)}</p>
              <AddToCartButton offer={o} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/** Placeholder until the cart exists (F8): the button is rendered but disabled. */
function AddToCartButton({ offer, big = false }: { offer: Offer; big?: boolean }) {
  return (
    <button
      type="button"
      disabled
      title="Cart coming soon"
      className={`rounded-md bg-accent font-bold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50 ${big ? 'w-full py-3' : 'px-4 py-2 text-sm'}`}
      aria-label={`Add to cart: ${offer.seller.name}, ${formatEur(offer.price_cents)}`}
    >
      Add to cart
    </button>
  )
}
