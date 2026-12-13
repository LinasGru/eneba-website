import { afterEach, describe, expect, it } from 'vitest'
import { cartSubtotal, MAX_LINES, useCartStore } from './cartStore'

const line = (offerId: number, priceCents = 1000) => ({
  offerId,
  slug: `p-${offerId}`,
  title: `Product ${offerId}`,
  imageUrl: '',
  platform: 'Steam',
  region: 'GLOBAL',
  sellerName: 'Seller',
  priceCents,
})

const cart = () => useCartStore.getState()

afterEach(() => cart().clear())

describe('cartStore', () => {
  it('adding the same offer twice increases its quantity', () => {
    cart().add(line(1))
    cart().add(line(1))
    expect(cart().lines).toHaveLength(1)
    expect(cart().lines[0]?.quantity).toBe(2)
  })

  it('keeps quantities between 1 and 10, like the API', () => {
    cart().add(line(1), 50)
    expect(cart().lines[0]?.quantity).toBe(10)
    cart().setQuantity(1, 0)
    expect(cart().lines[0]?.quantity).toBe(1)
  })

  it('refuses an 11th different offer', () => {
    for (let id = 1; id <= MAX_LINES; id++) expect(cart().add(line(id))).toBe(true)
    expect(cart().add(line(99))).toBe(false)
    expect(cart().lines).toHaveLength(MAX_LINES)
  })

  it('computes a display subtotal and removes lines', () => {
    cart().add(line(1, 1999), 2)
    cart().add(line(2, 500))
    expect(cartSubtotal(cart().lines)).toBe(4498)
    cart().remove(1)
    expect(cart().lines.map((l) => l.offerId)).toEqual([2])
  })
})
