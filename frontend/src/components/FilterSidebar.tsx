import { useState, type FormEvent, type ReactNode } from 'react'
import { csvValues, toggleCsv } from '../lib/filters'
import type { FilterOptions } from '../lib/types'
import { useI18n } from '../lib/useI18n'

type Props = {
  options: FilterOptions
  params: URLSearchParams
  /** Set (or with null, remove) URL params in one navigation. The page resets to 1 on any filter change. */
  onChange: (updates: Record<string, string | null>) => void
}

/** Collapsible sidebar section (native <details>, no JS state needed). */
function Panel({ title, count = 0, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <details open className="group border-b border-line/60 last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-lg font-bold">
        <span className="flex-1">{title}</span>
        {count > 0 && (
          <span className="grid size-5 place-items-center rounded-full bg-accent text-xs text-accent-ink">{count}</span>
        )}
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="px-5 pb-5">{children}</div>
    </details>
  )
}

function CheckboxList({ name, values, label, params, onChange }: {
  name: string
  values: string[]
  label?: (v: string) => string
  params: URLSearchParams
  onChange: Props['onChange']
}) {
  const selected = new Set(csvValues(params.get(name)))
  return (
    <div className="space-y-3">
      {values.map((v) => (
        <label key={v} className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={selected.has(v)}
            onChange={() => onChange({ [name]: toggleCsv(params.get(name), v) })}
          />
          {/* custom square checkbox, styled from the hidden input's state */}
          <span className="grid size-6 shrink-0 place-items-center border-2 border-white/70 peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-white">
            {selected.has(v) && (
              <svg viewBox="0 0 24 24" className="size-4 text-accent-ink" fill="none" stroke="currentColor" strokeWidth="3">
                <path d="m5 12 5 5 9-10" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          <span>{label ? label(v) : v}</span>
        </label>
      ))}
    </div>
  )
}

/** EUR text input <-> cents URL param */
const toEur = (cents: string | null) => (cents ? String(Number(cents) / 100) : '')
const toCents = (eur: string) => {
  const n = Number(eur.replace(',', '.'))
  return eur.trim() !== '' && Number.isFinite(n) && n >= 0 ? String(Math.round(n * 100)) : null
}

export function FilterSidebar({ options, params, onChange }: Props) {
  const { t, typeLabel, regionLabel } = useI18n()
  // Price inputs are local until submitted, so typing does not fire a request per keystroke.
  const [minEur, setMinEur] = useState(toEur(params.get('min_price')))
  const [maxEur, setMaxEur] = useState(toEur(params.get('max_price')))

  const applyPrice = (e: FormEvent) => {
    e.preventDefault()
    onChange({ min_price: toCents(minEur), max_price: toCents(maxEur) })
  }

  const field = 'h-12 w-full min-w-0 bg-field px-3 text-white placeholder:text-white/40 focus:outline-2 focus:outline-white'

  return (
    <aside className="bg-panel">
      <Panel title={t('filters.price')}>
        <form onSubmit={applyPrice} className="space-y-3">
          <div className="flex items-center gap-3">
            <input inputMode="decimal" aria-label={t('filters.min')} placeholder={String(Math.floor(options.price.min / 100))} value={minEur} onChange={(e) => setMinEur(e.target.value)} className={field} />
            <span>-</span>
            <input inputMode="decimal" aria-label={t('filters.max')} placeholder={String(Math.ceil(options.price.max / 100))} value={maxEur} onChange={(e) => setMaxEur(e.target.value)} className={field} />
          </div>
          <button type="submit" className="btn-outline w-full py-1.5 text-sm">{t('filters.apply')}</button>
        </form>
      </Panel>

      <Panel title={t('filters.type')} count={csvValues(params.get('type')).length}>
        <CheckboxList name="type" values={options.types} label={typeLabel} params={params} onChange={onChange} />
      </Panel>

      <Panel title={t('filters.platform')} count={csvValues(params.get('platform')).length}>
        <CheckboxList name="platform" values={options.platforms} params={params} onChange={onChange} />
      </Panel>

      <Panel title={t('filters.region')} count={csvValues(params.get('region')).length}>
        <CheckboxList name="region" values={options.regions} label={regionLabel} params={params} onChange={onChange} />
      </Panel>
    </aside>
  )
}
