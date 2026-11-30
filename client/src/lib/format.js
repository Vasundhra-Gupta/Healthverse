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

/** "Nov 30" from an ISO string, or the input if unparseable. */
export function shortDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return iso
  }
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
