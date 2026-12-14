import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { suggestQuery } from '../lib/catalog'
import { useDebounce } from '../lib/useDebounce'
import { useI18n } from '../lib/useI18n'

const DEBOUNCE_MS = 250
const MIN_CHARS = 2

/**
 * Header search with autocomplete (ARIA combobox pattern).
 *
 * typing -> 250 ms debounce -> GET /api/search/suggest?q= (TanStack Query, cached per query)
 * ↑/↓ move through suggestions + "see all results", Enter opens the active one
 * (or /search?q= when none is active), Esc closes, clicking outside closes.
 */
export function SearchBox() {
  const { t, money, regionLabel } = useI18n()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const urlQuery = pathname === '/search' ? (params.get('q') ?? '') : ''

  const [text, setText] = useState(urlQuery)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1) // -1 = nothing highlighted
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  // Keep the input in sync with the URL (back/forward on /search, leaving search).
  // React's "adjust state when a prop changes" pattern: compare during render, no effect needed.
  const [syncedUrlQuery, setSyncedUrlQuery] = useState(urlQuery)
  if (urlQuery !== syncedUrlQuery) {
    setSyncedUrlQuery(urlQuery)
    setText(urlQuery)
  }

  const query = text.trim()
  const debounced = useDebounce(query, DEBOUNCE_MS)
  const suggest = useQuery(suggestQuery(debounced))
  const items = debounced.length >= MIN_CHARS ? (suggest.data?.items ?? []) : []
  const showDropdown = open && query.length >= MIN_CHARS
  const optionCount = items.length + 1 // + "see all results" row

  // Close when clicking anywhere outside the search box.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const finish = () => {
    setOpen(false)
    setActive(-1)
    inputRef.current?.blur()
  }

  const goToSearch = () => {
    if (!query) return
    finish()
    navigate(`/search?q=${encodeURIComponent(query)}`)
  }

  const goToProduct = (slug: string) => {
    finish()
    setText('')
    navigate(`/product/${slug}`)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      // cycle through -1 (back in the input) .. optionCount-1 ("see all results")
      setActive((i) => {
        const next = i + step
        if (next < -1) return optionCount - 1
        if (next >= optionCount) return -1
        return next
      })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const item = items[active]
      if (item) goToProduct(item.slug)
      else goToSearch()
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    }
  }

  const optionId = (i: number) => `${listId}-opt-${i}`

  return (
    // Phones: a full-width second row under logo/cart. md+: fills the space between them.
    <div ref={rootRef} className="relative order-last basis-full md:order-none md:basis-auto md:flex-1">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          goToSearch()
        }}
        className="flex h-12 items-center gap-3 border border-white/80 px-4 focus-within:border-white focus-within:bg-white/5"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={t('header.search')}
          aria-label={t('header.searchLabel')}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-activedescendant={showDropdown && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          maxLength={100}
          className="w-full bg-transparent text-lg font-semibold placeholder:text-white/60 focus:outline-none"
        />
      </form>

      {showDropdown && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-[70vh] overflow-y-auto bg-surface shadow-2xl">
          {items.map((item, i) => (
            <li
              key={item.id}
              id={optionId(i)}
              role="option"
              aria-selected={active === i}
              onMouseDown={(e) => e.preventDefault()} // keep focus in the input
              onClick={() => goToProduct(item.slug)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-4 px-4 py-2 ${active === i ? 'bg-surface-2' : ''}`}
            >
              <img src={item.image_url} alt="" className="h-16 w-12 shrink-0 object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{highlight(item.title, debounced)}</p>
                <p className="text-xs font-bold tracking-wide text-teal uppercase">
                  {item.platform} · {regionLabel(item.region)}
                </p>
              </div>
              <p className="shrink-0 text-lg font-extrabold">
                {item.min_price_cents === null ? <span className="text-sm text-muted">{t('card.outOfStock')}</span> : money(item.min_price_cents)}
              </p>
            </li>
          ))}

          {items.length === 0 && (
            <li className="px-4 py-3 text-muted" role="presentation">
              {suggest.isFetching || debounced !== query ? t('search.searching') : t('search.noSuggestions')}
            </li>
          )}

          <li
            id={optionId(items.length)}
            role="option"
            aria-selected={active === items.length}
            onMouseDown={(e) => e.preventDefault()}
            onClick={goToSearch}
            onMouseEnter={() => setActive(items.length)}
            className={`cursor-pointer border-t border-border px-4 py-3 font-bold text-accent ${active === items.length ? 'bg-surface-2' : ''}`}
          >
            {t('search.seeAll', { q: query })} →
          </li>
        </ul>
      )}
    </div>
  )
}

/** Wraps the first case-insensitive occurrence of `q` in <mark>. Fuzzy matches are shown unmarked. */
function highlight(title: string, q: string): ReactNode {
  const start = q ? title.toLowerCase().indexOf(q.toLowerCase()) : -1
  if (start < 0) return title
  return (
    <>
      {title.slice(0, start)}
      <mark className="bg-transparent text-accent">{title.slice(start, start + q.length)}</mark>
      {title.slice(start + q.length)}
    </>
  )
}
