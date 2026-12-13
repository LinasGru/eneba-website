import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ErrorState } from '../components/ErrorState'
import { FilterSidebar } from '../components/FilterSidebar'
import { Pagination } from '../components/Pagination'
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard'
import { filtersQuery, listParams, productsQuery } from '../lib/catalog'

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Most offers' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'discount', label: 'Biggest discount' },
  { value: 'newest', label: 'Newest' },
]

/** Facet keys a user can clear; used for the "Clear filters" button. */
const FILTER_KEYS = ['platform', 'region', 'type', 'min_price', 'max_price']

/**
 * /store — filter sidebar + sort + product grid + pagination.
 * All state lives in the URL query string, so links, refresh and back/forward all work.
 */
export function StorePage() {
  const [params, setParams] = useSearchParams()
  const products = useQuery(productsQuery(listParams(params)))
  const filters = useQuery(filtersQuery())

  /** Apply several param changes in ONE navigation (two separate setParams calls would overwrite each other). */
  const update = (updates: Record<string, string | null>) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '') next.delete(key)
        else next.set(key, value)
      }
      if (!('page' in updates)) next.delete('page') // new filter/sort -> back to page 1
      return next
    })
  }

  const goToPage = (page: number) => {
    update({ page: page > 1 ? String(page) : null })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const hasFilters = FILTER_KEYS.some((k) => params.has(k))
  const data = products.data

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <div className="lg:sticky lg:top-20 lg:self-start">
        {filters.data ? (
          // key: re-mount when the URL price changes elsewhere (e.g. "Clear filters"), resetting the inputs
          <FilterSidebar
            key={`${params.get('min_price')}-${params.get('max_price')}`}
            options={filters.data}
            params={params}
            onChange={update}
          />
        ) : (
          <div className="h-64 animate-pulse rounded-lg border border-border bg-surface" />
        )}
      </div>

      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Store</h1>
            <p className="text-sm text-muted">
              {data ? `${data.total} products` : ' '}
              {hasFilters && (
                <button
                  type="button"
                  className="ml-3 font-semibold text-accent hover:underline"
                  onClick={() => setParams(new URLSearchParams())}
                >
                  Clear filters
                </button>
              )}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">Sort by</span>
            <select
              value={params.get('sort') ?? 'relevance'}
              onChange={(e) => update({ sort: e.target.value === 'relevance' ? null : e.target.value })}
              className="rounded-md border border-border bg-surface px-2 py-1.5"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {products.isError && !data && (
          <ErrorState error={products.error} onRetry={() => void products.refetch()} retrying={products.isFetching} />
        )}

        {products.isPending && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        )}

        {data && data.items.length === 0 && (
          <div className="rounded-lg border border-border bg-surface p-8 text-center text-muted">
            No products match these filters.
          </div>
        )}

        {data && data.items.length > 0 && (
          <div
            className={`grid grid-cols-2 gap-4 transition-opacity sm:grid-cols-3 xl:grid-cols-4 ${products.isPlaceholderData ? 'opacity-60' : ''}`}
          >
            {data.items.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}

        {data && <Pagination page={data.page} pages={data.pages} onChange={goToPage} />}
      </section>
    </div>
  )
}
