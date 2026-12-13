import { useI18n } from '../lib/useI18n'

type Props = {
  page: number
  pages: number
  onChange: (page: number) => void
}

/** Prev / numbered / next as square outlined buttons. At most 7 page numbers around the current one. */
export function Pagination({ page, pages, onChange }: Props) {
  const { t } = useI18n()
  if (pages <= 1) return null

  const start = Math.max(1, Math.min(page - 3, pages - 6))
  const numbers = Array.from({ length: Math.min(7, pages) }, (_, i) => start + i)
  const base = 'min-w-11 border-2 px-3 py-2 text-sm font-bold transition disabled:pointer-events-none disabled:opacity-40'
  const edge = `${base} border-white hover:bg-white hover:text-page`

  return (
    <nav aria-label={t('pagination.label')} className="flex flex-wrap items-center justify-center gap-2 pt-4">
      <button type="button" className={edge} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t('pagination.prev')}
      </button>
      {numbers.map((n) => (
        <button
          key={n}
          type="button"
          aria-current={n === page ? 'page' : undefined}
          className={`${base} ${n === page ? 'border-white bg-white text-page' : 'border-white/40 hover:border-white'}`}
          onClick={() => onChange(n)}
        >
          {n}
        </button>
      ))}
      <button type="button" className={edge} disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t('pagination.next')}
      </button>
    </nav>
  )
}
