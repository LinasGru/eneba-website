import { Link } from 'react-router'
import { useI18n } from '../lib/useI18n'
import { useCartCount } from '../stores/cartStore'

/** Header cart icon with the number of keys in the cart. */
export function CartLink() {
  const { t } = useI18n()
  const count = useCartCount()

  return (
    <Link to="/cart" className="relative shrink-0 p-1 hover:text-accent" aria-label={t('cart.linkLabel', { n: count })}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L21 8H6.2" strokeLinejoin="round" />
        <circle cx="9.5" cy="20" r="1.3" />
        <circle cx="17.5" cy="20" r="1.3" />
      </svg>
      {count > 0 && (
        <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center bg-accent px-1 text-xs font-extrabold text-accent-ink">
          {count}
        </span>
      )}
    </Link>
  )
}
