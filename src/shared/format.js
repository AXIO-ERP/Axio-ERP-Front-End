// The backend sends UTC timestamps. Values read from the database can arrive
// without a trailing "Z", so a missing zone is treated as UTC.
export function parseUtc(value) {
  if (!value) return null
  const text = String(value)
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(text)
  const date = new Date(hasZone ? text : `${text}Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value) {
  const date = parseUtc(value)
  return date ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
}

export function formatDateTime(value) {
  const date = parseUtc(value)
  return date
    ? date.toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'
}

// Table display only. Every API call keeps using the full GUID.
export const shortId = (id) => (id ? String(id).slice(0, 8) : '—')

export function initials(name) {
  return (
    String(name ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase() || '?'
  )
}
