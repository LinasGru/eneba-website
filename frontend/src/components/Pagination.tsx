type Props = {
  page: number
  pages: number
  onChange: (page: number) => void
}

/** Prev / numbered / next. Shows at most 7 page numbers around the current page. */
export function Pagination({ page, pages, onChange }: Props) {
  if (pages <= 1) return null

  const start = Math.max(1, Math.min(page - 3, pages - 6))
  const numbers = Array.from({ length: Math.min(7, pages) }, (_, i) => start + i)
  const btn = 'min-w-9 rounded-md border border-border px-3 py-1.5 text-sm font-semibold disabled:opacity-40'

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-2">
      <button type="button" className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ‹ Prev
      </button>
      {numbers.map((n) => (
        <button
          key={n}
          type="button"
          aria-current={n === page ? 'page' : undefined}
          className={`${btn} ${n === page ? 'border-accent bg-accent text-accent-ink' : 'hover:border-accent/60'}`}
          onClick={() => onChange(n)}
        >
          {n}
        </button>
      ))}
      <button type="button" className={btn} disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next ›
      </button>
    </nav>
  )
}
