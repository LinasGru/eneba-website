import type { ProductType } from './types'

const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' })

/** 2999 -> "€29.99". All amounts travel as integer cents; formatting happens only here. */
export function formatEur(cents: number): string {
  return eur.format(cents / 100)
}

/** Whole-percent discount of price vs MSRP, or null when there is none worth showing. */
export function discountPercent(priceCents: number | null, msrpCents: number): number | null {
  if (priceCents === null || msrpCents <= 0 || priceCents >= msrpCents) return null
  const pct = Math.round((1 - priceCents / msrpCents) * 100)
  return pct >= 1 ? pct : null
}

export const TYPE_LABELS: Record<ProductType, string> = {
  game: 'Games',
  dlc: 'DLC',
  gift_card: 'Gift cards',
  subscription: 'Subscriptions',
}
