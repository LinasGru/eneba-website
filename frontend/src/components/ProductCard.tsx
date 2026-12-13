import { Link } from 'react-router'
import { discountPercent, formatEur } from '../lib/format'
import type { ProductListItem } from '../lib/types'

export function ProductCard({ product }: { product: ProductListItem }) {
  const price = product.min_price_cents // null = out of stock
  const discount = discountPercent(price, product.msrp_cents)

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-border bg-surface transition hover:-translate-y-0.5 hover:border-accent/60"
    >
      <div className="relative aspect-[2/1] bg-surface-2">
        <img src={product.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
        {discount !== null && (
          <span className="absolute left-2 top-2 rounded bg-success px-1.5 py-0.5 text-xs font-bold text-page">
            -{discount}%
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
          <span className="rounded bg-surface-2 px-1.5 py-0.5">{product.platform}</span>
          <span className="rounded bg-surface-2 px-1.5 py-0.5">{product.region}</span>
        </div>
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-accent">{product.title}</h3>

        <div className="mt-auto">
          {price === null ? (
            <p className="text-sm font-semibold text-muted">Out of stock</p>
          ) : (
            <>
              {discount !== null && (
                <p className="text-xs text-muted line-through">{formatEur(product.msrp_cents)}</p>
              )}
              <p className="text-xs text-muted">
                From <span className="text-lg font-bold text-white">{formatEur(price)}</span>
              </p>
            </>
          )}
        </div>
      </div>
    </Link>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-lg border border-border bg-surface">
      <div className="aspect-[2/1] bg-surface-2" />
      <div className="space-y-2 p-3">
        <div className="h-3 w-1/3 rounded bg-surface-2" />
        <div className="h-4 w-full rounded bg-surface-2" />
        <div className="h-5 w-1/2 rounded bg-surface-2" />
      </div>
    </div>
  )
}
