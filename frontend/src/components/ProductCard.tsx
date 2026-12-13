import { Link } from 'react-router'
import { discountPercent } from '../lib/format'
import type { ProductListItem } from '../lib/types'
import { useI18n } from '../lib/useI18n'

/**
 * Store card: portrait cover with the platform on a dark strip at its bottom,
 * dark body with title, region (teal), "From" + struck MSRP + lime discount, big price.
 */
export function ProductCard({ product }: { product: ProductListItem }) {
  const { t, money, regionLabel } = useI18n()
  const price = product.min_price_cents // null = out of stock
  const discount = discountPercent(price, product.msrp_cents)

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group flex flex-col border border-transparent bg-surface transition hover:border-teal"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-surface-2">
        <img
          src={product.image_url}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-black/60 py-1 text-xs font-bold">
          <PlatformDot />
          {product.platform}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 min-h-10 text-sm leading-5 font-bold">{product.title}</h3>
        <p className="mt-2 text-sm font-bold tracking-wide text-teal uppercase">{regionLabel(product.region)}</p>

        <div className="mt-auto pt-3">
          {price === null ? (
            <p className="text-lg font-bold text-muted">{t('card.outOfStock')}</p>
          ) : (
            <>
              <p className="text-sm text-muted">
                {t('card.from')}{' '}
                {discount !== null && (
                  <>
                    <span className="line-through">{money(product.msrp_cents)}</span>{' '}
                    <span className="font-bold text-lime">-{discount}%</span>
                  </>
                )}
              </p>
              <p className="text-2xl leading-tight font-extrabold">{money(price)}</p>
            </>
          )}
        </div>
      </div>
    </Link>
  )
}

/** Neutral platform marker (no third-party logos). */
function PlatformDot() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5">
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="8" cy="8" r="2.5" fill="currentColor" />
    </svg>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse bg-surface">
      <div className="aspect-[3/4] bg-surface-2" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-full bg-surface-2" />
        <div className="h-3 w-1/3 bg-surface-2" />
        <div className="h-6 w-1/2 bg-surface-2" />
      </div>
    </div>
  )
}
