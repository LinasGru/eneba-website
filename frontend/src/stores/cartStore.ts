import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const MAX_QUANTITY = 10 // per offer, same limit as the API
export const MAX_LINES = 10

/**
 * One cart line. Only offerId + quantity are ever sent to the API; the rest is a snapshot
 * for display (the server recomputes prices and the order shows the real total).
 */
export type CartLine = {
  offerId: number
  quantity: number
  slug: string
  title: string
  imageUrl: string
  platform: string
  region: string
  sellerName: string
  priceCents: number
}

type CartState = {
  lines: CartLine[]
  /** Adds one key (or `quantity`) of an offer; returns false if the cart is full. */
  add: (line: Omit<CartLine, 'quantity'>, quantity?: number) => boolean
  setQuantity: (offerId: number, quantity: number) => void
  remove: (offerId: number) => void
  clear: () => void
}

const clamp = (n: number) => Math.max(1, Math.min(MAX_QUANTITY, Math.floor(n)))

/** Shopping cart, kept in localStorage so it survives reloads and the login redirect. */
export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      add: (line, quantity = 1) => {
        const lines = get().lines
        const existing = lines.find((l) => l.offerId === line.offerId)
        if (existing) {
          set({ lines: lines.map((l) => (l === existing ? { ...l, quantity: clamp(l.quantity + quantity) } : l)) })
          return true
        }
        if (lines.length >= MAX_LINES) return false
        set({ lines: [...lines, { ...line, quantity: clamp(quantity) }] })
        return true
      },
      setQuantity: (offerId, quantity) =>
        set({ lines: get().lines.map((l) => (l.offerId === offerId ? { ...l, quantity: clamp(quantity) } : l)) }),
      remove: (offerId) => set({ lines: get().lines.filter((l) => l.offerId !== offerId) }),
      clear: () => set({ lines: [] }),
    }),
    { name: 'keybay-cart' },
  ),
)

export const useCartCount = () => useCartStore((s) => s.lines.reduce((n, l) => n + l.quantity, 0))

/** Display-only subtotal from the snapshot prices. */
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((sum, l) => sum + l.priceCents * l.quantity, 0)
