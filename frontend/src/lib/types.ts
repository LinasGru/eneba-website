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

export type ProductDetail = Omit<ProductListItem, 'offer_count'> & {
  description: string
  genre: string
  release_date: string | null
  offers: Offer[]
}
