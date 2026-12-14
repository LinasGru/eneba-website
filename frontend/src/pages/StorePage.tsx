import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ErrorState } from '../components/ErrorState'
import { FilterSidebar } from '../components/FilterSidebar'
import { Pagination } from '../components/Pagination'
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard'
import { filtersQuery, listParams, productsQuery } from '../lib/catalog'
import { csvValues, toggleCsv } from '../lib/filters'
import { hasKey } from '../lib/i18n'
import { useI18n } from '../lib/useI18n'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const SORTS = ['relevance', 'price_asc', 'price_desc', 'discount', 'newest'] as const

/**
 * /store and /search — heading, filter sidebar, active-filter chips, results count, sort, grid, pagination.
 * All state lives in the URL query string, so links, refresh and back/forward all work.
 * In search mode the text query (?q=) is part of the listing and survives "Clear all".
 */
export function StorePage({ mode = 'store' }: { mode?: 'store' | 'search' }) {
  const [params, setParams] = useSearchParams()
  const q = mode === 'search' ? (params.get('q') ?? '').trim() : ''
  const { t, money, typeLabel, regionLabel } = useI18n()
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

  const clearAll = () => setParams(q ? new URLSearchParams({ q }) : new URLSearchParams())

  const goToPage = (page: number) => {
    update({ page: page > 1 ? String(page) : null })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Active filter chips: one per selected value, plus price range.
  const chips: { key: string; label: string; remove: Record<string, string | null> }[] = []
  for (const name of ['type', 'platform', 'region'] as const) {
    for (const v of csvValues(params.get(name))) {
      chips.push({
        key: `${name}:${v}`,
        label: name === 'type' ? typeLabel(v) : name === 'region' ? regionLabel(v) : v,
        remove: { [name]: toggleCsv(params.get(name), v) },
      })
    }
  }
  const min = params.get('min_price')
  const max = params.get('max_price')
  if (min || max) {
    chips.push({
      key: 'price',
      label: `${min ? money(Number(min)) : money(0)} – ${max ? money(Number(max)) : '∞'}`,
      remove: { min_price: null, max_price: null },
    })
  }

  const types = csvValues(params.get('type'))
  const headingKey = `store.heading.${types.length === 1 ? types[0] : 'all'}`
  const heading = q ? t('search.heading', { q }) : hasKey(headingKey) ? t(headingKey) : t('store.heading.all')
  useDocumentTitle(heading)
  const data = products.data

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{heading}</h1>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="lg:sticky lg:top-36 lg:self-start">
          {filters.data ? (
            // key: re-mount when the URL price changes elsewhere (chip removed, "Clear all"), resetting the inputs
            <FilterSidebar key={`${min}-${max}`} options={filters.data} params={params} onChange={update} />
          ) : (
            <div className="h-96 animate-pulse bg-panel" />
          )}
        </div>

        <section className="min-w-0 space-y-5">
          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              {chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => update(c.remove)}
                  className="flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-semibold hover:bg-surface-2"
                  aria-label={t('store.removeFilter', { label: c.label })}
                >
                  {c.label}
                  <span aria-hidden="true" className="text-muted">✕</span>
                </button>
              ))}
              <button type="button" className="text-lg text-accent hover:underline" onClick={clearAll}>
                {t('store.clearAll')}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>
              {t('store.results')} <span className="font-bold">{data ? data.total : '…'}</span>
            </p>
            <label className="flex items-center gap-2 font-bold">
              <span className="sr-only">{t('store.sortBy')}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M7 4v16m0 0-3-3m3 3 3-3M14 6h7M14 12h5M14 18h3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <select
                value={params.get('sort') ?? 'relevance'}
                onChange={(e) => update({ sort: e.target.value === 'relevance' ? null : e.target.value })}
                className="cursor-pointer bg-transparent text-lg font-bold focus:outline-none [&>option]:bg-surface"
              >
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {s === 'relevance' && q ? t('sort.relevanceSearch') : t(`sort.${s}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {products.isError && !data && (
            <ErrorState error={products.error} onRetry={() => void products.refetch()} retrying={products.isFetching} />
          )}

          {products.isPending && (
            <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          )}

          {data && data.items.length === 0 && (
            <div className="bg-surface p-10 text-center">
              <p className="text-lg font-bold">{q && chips.length === 0 ? t('search.noResults', { q }) : t('store.noResults')}</p>
              {chips.length > 0 && (
                <button type="button" className="btn-outline mt-4" onClick={clearAll}>
                  {t('store.clearAllFilters')}
                </button>
              )}
            </div>
          )}

          {data && data.items.length > 0 && (
            <div className={`grid grid-cols-2 gap-6 transition-opacity md:grid-cols-3 xl:grid-cols-4 ${products.isPlaceholderData ? 'opacity-60' : ''}`}>
              {data.items.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}

          {data && <Pagination page={data.page} pages={data.pages} onChange={goToPage} />}
        </section>
      </div>
    </div>
  )
}
