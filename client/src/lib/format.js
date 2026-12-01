// Small display helpers used across pages.

const nf = new Intl.NumberFormat('en-IN')

/**
 * Format a number with up to `d` decimals and thousands separators.
 * Returns "—" for null/undefined/NaN.
 */
export function fmt(n, d = 0) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return nf.format(Number(Number(n).toFixed(d)))
}

/** "310 kcal" or "—". */
export function kcal(n) {
  return n == null ? '—' : `${fmt(n)} kcal`
}

/** Rounds and appends "%". */
export function pct(n) {
  return n == null ? '—' : `${Math.round(n)}%`
}

/** Minutes east of UTC, matching the `X-TZ-Offset` header. */
export function tzOffset() {
  return -new Date().getTimezoneOffset()
}

/** YYYY-MM-DD in local time. */
export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

/**
 * Parse "YYYY-MM-DD" as a LOCAL date (new Date("2026-12-01") is UTC midnight,
 * which shows the previous day west of Greenwich).
 */
export function parseLocalDate(iso) {
  if (!iso) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d
}

/** "Nov 30" from an ISO string, or the input if unparseable. */
export function shortDate(iso) {
  if (!iso) return '—'
  const d = parseLocalDate(iso)
  if (!d) return iso
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
}

/** "Monday, Dec 1" / "Today" / "Yesterday" for a YYYY-MM-DD string. */
export function dayLabel(iso) {
  const d = parseLocalDate(iso)
  if (!d) return iso || '—'
  const today = parseLocalDate(todayISO())
  const diff = Math.round((today - d) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  })
}

/** "5 min ago", "2 h ago", or a date. */
export function timeAgo(iso) {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const mins = Math.round((Date.now() - t) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.round(mins / 60)
  if (h < 24) return `${h} h ago`
  return shortDate(new Date(t).toISOString().slice(0, 10))
}

/** "9:41 AM" from an ISO timestamp. */
export function shortTime(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

/** Human label for a goal_type enum. */
export function goalLabel(goal) {
  const map = {
    lose_weight: 'Lose weight',
    gain_muscle: 'Gain muscle',
    maintain: 'Maintain',
    eat_healthier: 'Eat healthier',
    manage_condition: 'Manage a condition',
  }
  return map[goal] || '—'
}

/** "still_hungry" → "Still hungry" */
export function humanize(value) {
  if (value == null) return '—'
  const s = String(value).replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** First letter for avatars. */
export function initials(name, fallback = 'H') {
  const n = String(name || '').trim()
  return (n ? n[0] : fallback).toUpperCase()
}

/** Clamp a number to a range. */
export function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n))
}

/** Convert hex "#RRGGBB" to "rgba(r,g,b,a)". Used for translucent overlays. */
export function hexToRgba(hex, alpha = 1) {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}
