import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api } from './api'
import type { FilterOptions, ProductDetail, ProductPage, SuggestResponse } from './types'

/**
 * TanStack Query definitions for the catalog. The query string from the URL is passed through
 * as-is (it is already the API's format), so the URL is the single source of truth for filters.
 */

/** Only these URL params are forwarded to /api/products (keeps cache keys clean). */
const LIST_PARAMS = ['q', 'platform', 'region', 'type', 'min_price', 'max_price', 'sort', 'page'] as const

export function listParams(search: URLSearchParams): string {
  const out = new URLSearchParams()
  for (const key of LIST_PARAMS) {
    const value = search.get(key)
    if (value) out.set(key, value)
  }
  out.sort()
  return out.toString()
}

export const productsQuery = (params: string) =>
  queryOptions({
    queryKey: ['products', params],
    queryFn: ({ signal }) => api<ProductPage>(`/api/products${params ? `?${params}` : ''}`, { signal }),
    placeholderData: keepPreviousData, // keep showing the old grid while the next page/filter loads
  })

export const filtersQuery = () =>
  queryOptions({
    queryKey: ['product-filters'],
    queryFn: ({ signal }) => api<FilterOptions>('/api/products/filters', { signal }),
    staleTime: 10 * 60_000,
  })

/**
 * Autocomplete. Each query string is its own cache entry, so a slow response for an old query
 * can never overwrite the results for what the user has typed since.
 */
export const suggestQuery = (q: string) =>
  queryOptions({
    queryKey: ['suggest', q],
    queryFn: ({ signal }) => api<SuggestResponse>(`/api/search/suggest?q=${encodeURIComponent(q)}`, { signal }),
    enabled: q.length >= 2,
    staleTime: 60_000,
    placeholderData: keepPreviousData, // keep the dropdown stable while the next query loads
  })

export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ['product', slug],
    queryFn: ({ signal }) => api<ProductDetail>(`/api/products/${encodeURIComponent(slug)}`, { signal }),
  })
