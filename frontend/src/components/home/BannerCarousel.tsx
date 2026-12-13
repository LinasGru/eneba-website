import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { blockQuery, type BannerData, type HomeBlock } from '../../lib/home'
import { useI18n } from '../../lib/useI18n'
import { ErrorState } from '../ErrorState'

const AUTO_ADVANCE_MS = 6000

/** Hero carousel for a "banner" block: auto-advances, pauses on hover/focus, arrows + dots. */
export function BannerCarousel({ block }: { block: HomeBlock }) {
  const { t } = useI18n()
  const banners = useQuery(blockQuery<BannerData>(block.source_url))
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = banners.data?.items.length ?? 0

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (paused || count < 2 || reducedMotion) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), AUTO_ADVANCE_MS)
    return () => clearInterval(timer)
  }, [paused, count])

  if (banners.isPending) return <div className="aspect-[3/1] animate-pulse bg-surface" />
  if (banners.isError) {
    return <ErrorState error={banners.error} onRetry={() => void banners.refetch()} retrying={banners.isFetching} />
  }
  if (count === 0) return null

  const current = banners.data.items[index % count]!
  const go = (i: number) => setIndex((i + count) % count)

  return (
    <section
      aria-roledescription="carousel"
      aria-label={block.title}
      className="relative overflow-hidden bg-surface"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative aspect-[3/1] min-h-56">
        <img key={current.id} src={current.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
        <div className="absolute inset-y-0 left-0 flex max-w-xl flex-col justify-center gap-4 p-8 sm:p-12">
          <h2 className="text-3xl leading-tight font-extrabold sm:text-5xl">{current.title}</h2>
          {current.subtitle && <p className="text-lg text-white/85">{current.subtitle}</p>}
          <Link to={current.cta_url} className="btn-primary self-start">
            {t('home.shopNow')}
          </Link>
        </div>
      </div>

      {count > 1 && (
        <>
          <button type="button" onClick={() => go(index - 1)} aria-label={t('home.prevSlide')} className="absolute top-1/2 left-2 -translate-y-1/2 bg-black/40 p-2 text-3xl leading-none hover:bg-black/70">
            ‹
          </button>
          <button type="button" onClick={() => go(index + 1)} aria-label={t('home.nextSlide')} className="absolute top-1/2 right-2 -translate-y-1/2 bg-black/40 p-2 text-3xl leading-none hover:bg-black/70">
            ›
          </button>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
            {banners.data.items.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => go(i)}
                aria-label={t('home.goToSlide', { n: i + 1 })}
                aria-current={i === index % count}
                className={`h-1.5 w-8 transition ${i === index % count ? 'bg-accent' : 'bg-white/40 hover:bg-white/70'}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
