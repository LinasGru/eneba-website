/** Whole-percent discount of price vs MSRP, or null when there is none worth showing. */
export function discountPercent(priceCents: number | null, msrpCents: number): number | null {
  if (priceCents === null || msrpCents <= 0 || priceCents >= msrpCents) return null
  const pct = Math.round((1 - priceCents / msrpCents) * 100)
  return pct >= 1 ? pct : null
}

// Money and labels are formatted per language: see useI18n() (money, typeLabel, regionLabel).
