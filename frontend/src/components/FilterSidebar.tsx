import { useState, type FormEvent } from 'react'
import { TYPE_LABELS } from '../lib/format'
import type { FilterOptions, ProductType } from '../lib/types'

type Props = {
  options: FilterOptions
  params: URLSearchParams
  /** Set (or with null, remove) URL params in one navigation. The page resets to 1 on any filter change. */
  onChange: (updates: Record<string, string | null>) => void
}

/** Toggle one value inside a comma-separated URL param, e.g. platform=Steam,Xbox */
function toggleCsv(current: string | null, value: string): string | null {
  const set = new Set((current ?? '').split(',').filter(Boolean))
  if (set.has(value)) set.delete(value)
  else set.add(value)
  return set.size ? [...set].join(',') : null
}

function CheckboxGroup({ title, name, values, label, params, onChange }: {
  title: string
  name: string
  values: string[]
  label?: (v: string) => string
  params: URLSearchParams
  onChange: Props['onChange']
}) {
  const selected = new Set((params.get(name) ?? '').split(',').filter(Boolean))
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{title}</legend>
      {values.map((v) => (
        <label key={v} className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[var(--color-accent)]"
            checked={selected.has(v)}
            onChange={() => onChange({ [name]: toggleCsv(params.get(name), v) })}
          />
          {label ? label(v) : v}
        </label>
      ))}
    </fieldset>
  )
}

/** EUR text input <-> cents URL param */
const toEur = (cents: string | null) => (cents ? String(Number(cents) / 100) : '')
const toCents = (eur: string) => {
  const n = Number(eur.replace(',', '.'))
  return eur.trim() !== '' && Number.isFinite(n) && n >= 0 ? String(Math.round(n * 100)) : null
}

export function FilterSidebar({ options, params, onChange }: Props) {
  // Price inputs are local until "Apply", so typing does not fire a request per keystroke.
  const [minEur, setMinEur] = useState(toEur(params.get('min_price')))
  const [maxEur, setMaxEur] = useState(toEur(params.get('max_price')))

  const applyPrice = (e: FormEvent) => {
    e.preventDefault()
    onChange({ min_price: toCents(minEur), max_price: toCents(maxEur) })
  }

  return (
    <aside className="space-y-6 rounded-lg border border-border bg-surface p-4">
      <form onSubmit={applyPrice} className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wide text-muted">Price, €</p>
        <div className="flex items-center gap-2">
          <input
            inputMode="decimal"
            aria-label="Minimum price in euro"
            placeholder={String(Math.floor(options.price.min / 100))}
            value={minEur}
            onChange={(e) => setMinEur(e.target.value)}
            className="w-full rounded-md border border-border bg-page px-2 py-1.5 text-sm"
          />
          <span className="text-muted">–</span>
          <input
            inputMode="decimal"
            aria-label="Maximum price in euro"
            placeholder={String(Math.ceil(options.price.max / 100))}
            value={maxEur}
            onChange={(e) => setMaxEur(e.target.value)}
            className="w-full rounded-md border border-border bg-page px-2 py-1.5 text-sm"
          />
        </div>
        <button type="submit" className="w-full rounded-md bg-surface-2 py-1.5 text-sm font-semibold hover:bg-border">
          Apply
        </button>
      </form>

      <CheckboxGroup
        title="Type"
        name="type"
        values={options.types}
        label={(v) => TYPE_LABELS[v as ProductType] ?? v}
        params={params}
        onChange={onChange}
      />
      <CheckboxGroup title="Platform" name="platform" values={options.platforms} params={params} onChange={onChange} />
      <CheckboxGroup title="Region" name="region" values={options.regions} params={params} onChange={onChange} />
    </aside>
  )
}
