/** Shapes of the API's JSON responses (snake_case, as sent by the backend). Money is EUR cents. */

export type ProductType = 'game' | 'dlc' | 'gift_card' | 'subscription'

export type ProductListItem = {
  id: number
  slug: string
  title: string
  image_url: string
  platform: string
  region: string
  type: ProductType
  msrp_cents: number
  /** Cheapest in-stock offer; null when out of stock. */
  min_price_cents: number | null
  offer_count: number
}

export type ProductPage = {
  items: ProductListItem[]
  total: number
  page: number
  pages: number
  page_size: number
}

export type SuggestResponse = {
  query: string
  items: ProductListItem[]
}

export type FilterOptions = {
  platforms: string[]
  regions: string[]
  types: ProductType[]
  price: { min: number; max: number }
}

export type Offer = {
  id: number
  price_cents: number
  in_stock: number
  seller: { id: number; name: string; rating: number; sales_count: number }
}

/** "expired" is computed by the server for pending orders past their 15 minutes. */
export type OrderStatus = 'pending' | 'paid' | 'failed' | 'expired'

export type OrderItem = {
  offer_id: number
  slug: string
  title: string
  image_url: string
  platform: string
  region: string
  seller_name: string
  unit_price_cents: number
  quantity: number
  /** Key codes; empty until the order is paid. */
  keys: string[]
}

export type Order = {
  id: number
  status: OrderStatus
  total_cents: number
  created_at: string
  paid_at: string | null
  /** Only while pending. */
  expires_at: string | null
  expires_in_seconds: number | null
  items: OrderItem[]
  card_last4?: string
}

export type OrderSummary = {
  id: number
  status: OrderStatus
  total_cents: number
  created_at: string
  paid_at: string | null
  key_count: number
  line_count: number
  first_title: string | null
}

export type ProductDetail =Omit<ProductListItem, 'offer_count'> & {
  description: string
  genre: string
  release_date: string | null
  offers: Offer[]
}
