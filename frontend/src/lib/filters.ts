/** Helpers for comma-separated list params in the URL, e.g. ?platform=Steam,Xbox */

export const csvValues = (value: string | null): string[] => (value ?? '').split(',').filter(Boolean)

/** Add the value if missing, remove it if present. Returns null when the list becomes empty. */
export function toggleCsv(current: string | null, value: string): string | null {
  const set = new Set(csvValues(current))
  if (set.has(value)) set.delete(value)
  else set.add(value)
  return set.size ? [...set].join(',') : null
}
