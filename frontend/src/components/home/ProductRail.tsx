import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { blockQuery, type HomeBlock, type ProductBlockData } from '../../lib/home'
import { useI18n } from '../../lib/useI18n'
import { ErrorState } from '../ErrorState'
import { ProductCard, ProductCardSkeleton } from '../ProductCard'

/**
 * A titled row of product cards ("bestsellers", "deals" blocks) with a "Show all" button.
 * Scrolls horizontally on small screens, 6-column grid on wide ones.
 */
export function ProductRail({ block }: { block: HomeBlock }) {
  const { t } = useI18n()
  const data = useQuery(blockQuery<ProductBlockData>(block.source_url))
  const row = 'grid auto-cols-[minmax(170px,1fr)] grid-flow-col gap-5 overflow-x-auto pb-2 xl:grid-flow-row xl:grid-cols-6'

  return (
    <section className="space-y-5">
      <h2 className="text-3xl font-extrabold">{block.title}</h2>

      {data.isPending && (
        <div className={row}>
          {Array.from({ length: 6 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      )}

      {data.isError && <ErrorState error={data.error} onRetry={() => void data.refetch()} retrying={data.isFetching} />}

      {data.isSuccess && (
        <>
          <div className={`${row} snap-x`}>
            {data.data.items.slice(0, 12).map((p) => (
              <div key={p.id} className="snap-start">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
          {data.data.more_url && (
            <div className="flex justify-center">
              <Link to={data.data.more_url} className="btn-outline min-w-60">
                {t('home.showAll')}
              </Link>
            </div>
          )}
        </>
      )}
    </section>
  )
}
