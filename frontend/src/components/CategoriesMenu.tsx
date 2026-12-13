import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { filtersQuery } from '../lib/catalog'
import { useI18n } from '../lib/useI18n'

/**
 * "☰ Categories" button + slide-in drawer from the left.
 * Types and platforms come from /api/products/filters, so new platforms appear without a frontend change.
 */
export function CategoriesMenu() {
  const [open, setOpen] = useState(false)
  const { t, typeLabel } = useI18n()
  const filters = useQuery({ ...filtersQuery(), enabled: open })

  // Esc closes; page behind does not scroll while the drawer is open.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  const close = () => setOpen(false)
  const item = 'flex items-center justify-between px-6 py-3 text-lg hover:bg-white/10'

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="categories-drawer"
        className="mr-2 flex items-center gap-2 font-semibold whitespace-nowrap hover:text-accent"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
        </svg>
        {t('nav.categories')}
      </button>

      {open && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60" onClick={close} aria-hidden="true" />
          <aside
            id="categories-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.categories')}
            className="absolute inset-y-0 left-0 flex w-[min(400px,90vw)] flex-col overflow-y-auto bg-page shadow-2xl"
          >
            <div className="flex h-20 items-center justify-between border-b border-line/60 px-6">
              <span className="text-3xl font-extrabold tracking-tight">
                key<span className="text-accent">bay</span>
              </span>
              <button type="button" onClick={close} aria-label={t('nav.close')} className="p-2 hover:text-accent" autoFocus>
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <nav className="py-3">
              <Link to="/store" onClick={close} className={item}>{t('nav.all')}</Link>
              <Link to="/store?sort=discount" onClick={close} className={item}>{t('nav.deals')}</Link>
              <Link to="/store?sort=newest" onClick={close} className={item}>{t('nav.newest')}</Link>

              <p className="mt-4 px-6 pb-1 text-xs font-bold tracking-wider text-muted uppercase">{t('nav.byType')}</p>
              {(filters.data?.types ?? ['game', 'dlc', 'gift_card', 'subscription']).map((type) => (
                <Link key={type} to={`/store?type=${type}`} onClick={close} className={item}>
                  {typeLabel(type)} <span aria-hidden="true">›</span>
                </Link>
              ))}

              <p className="mt-4 px-6 pb-1 text-xs font-bold tracking-wider text-muted uppercase">{t('nav.byPlatform')}</p>
              {filters.isPending && <div className="mx-6 h-40 animate-pulse bg-panel" />}
              {filters.data?.platforms.map((platform) => (
                <Link key={platform} to={`/store?platform=${encodeURIComponent(platform)}`} onClick={close} className={item}>
                  {platform} <span aria-hidden="true">›</span>
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}
    </>
  )
}
