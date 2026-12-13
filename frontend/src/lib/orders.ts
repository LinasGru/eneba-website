import { queryOptions } from '@tanstack/react-query'
import { api } from './api'
import { queryClient } from './queryClient'
import type { Order, OrderSummary } from './types'

/** Order data is private: every key starts with 'orders' so logout can drop it all at once. */
export const ordersQuery = () =>
  queryOptions({
    queryKey: ['orders'],
    queryFn: ({ signal }) => api<OrderSummary[]>('/api/orders', { signal }),
    staleTime: 0,
  })

export const orderQuery = (id: number) =>
  queryOptions({
    queryKey: ['orders', id],
    queryFn: ({ signal }) => api<Order>(`/api/orders/${id}`, { signal }),
    staleTime: 0,
  })

/** Only offer ids and quantities are sent; the server decides prices. */
export const createOrder = (items: { offer_id: number; quantity: number }[]) =>
  api<Order>('/api/orders', { method: 'POST', body: { items } })

export const payOrder = (id: number, cardNumber: string) =>
  api<Order>(`/api/orders/${id}/pay`, { method: 'POST', body: { card_number: cardNumber } })

/** Stock changed (keys reserved, sold or released): refetch catalog data that shows it. */
export function refreshStock() {
  for (const key of ['products', 'product', 'block']) {
    void queryClient.invalidateQueries({ queryKey: [key] })
  }
}
