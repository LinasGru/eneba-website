import { queryOptions } from '@tanstack/react-query'
import { api } from './api'
import type { ProductListItem } from './types'

/** One homepage section as described by GET /api/home. */
export type HomeBlock = {
  id: number
  type: string // 'banner' | 'bestsellers' | 'deals' today; unknown types are skipped by the frontend
  title: string
  source_url: string
}

export type Banner = {
  id: number
  title: string
  subtitle: string
  image_url: string
  cta_url: string
}

/** Every block endpoint answers { items, more_url }. */
export type BlockData<T> = {
  items: T[]
  more_url: string | null
}

export type BannerData = BlockData<Banner>
export type ProductBlockData = BlockData<ProductListItem>

export const homeQuery = () =>
  queryOptions({
    queryKey: ['home'],
    queryFn: ({ signal }) => api<HomeBlock[]>('/api/home', { signal }),
    staleTime: 60_000,
  })

/** Data for one block, fetched from the URL the server gave us. */
export const blockQuery = <T,>(sourceUrl: string) =>
  queryOptions({
    queryKey: ['block', sourceUrl],
    queryFn: ({ signal }) => api<T>(sourceUrl, { signal }),
    staleTime: 60_000,
  })
