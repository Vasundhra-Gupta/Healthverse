// Centralised colour helpers used across ScoreRing, ReasonList, RangeBar,
// Heatmap, Home, Progress, MealDetail, Impact, etc.

/**
 * Score → colour, based on the HealthVerse grade bands.
 * @param {number|null|undefined} score
 * @returns {string} hex colour
 */
export function scoreColor(score) {
  if (score == null || Number.isNaN(score)) return '#94A3B8' // slate fallback
  if (score >= 85) return '#12A150' // great
  if (score >= 70) return '#7BC043' // good
  if (score >= 55) return '#F5A524' // okay
  return '#EF6A4C'                  // needs work
}

/**
 * Grade string ("A", "B+", "Needs work", etc.) → colour.
 * Matches by first letter so "A+", "A", "A-" all resolve identically.
 * @param {string} grade
 * @returns {string} hex colour
 */
export function gradeColor(grade = '') {
  const g = String(grade).trim().toUpperCase()
  if (g.startsWith('A')) return '#12A150'
  if (g.startsWith('B')) return '#7BC043'
  if (g.startsWith('C')) return '#F5A524'
  return '#EF6A4C'
}

/**
 * Backend status strings → colour.
 * Used by RangeBar (lab metrics) and StatusChip.
 */
export const statusColor = {
  great: '#12A150',
  good: '#7BC043',
  okay: '#F5A524',
  'needs-work': '#EF6A4C',
  needs_work: '#EF6A4C',
  normal: '#12A150',
  high: '#D92D20',
  low: '#D92D20',
  borderline: '#F5A524',
  in_range: '#12A150',
  improved: '#12A150',
  worsened: '#EF6A4C',
  stable: '#F5A524'
}

/**
 * Convenience: get a colour for a status string, defaulting to teal.
 * @param {string} status
 * @returns {string}
 */
export function statusToColor(status) {
  if (!status) return 'var(--color-teal)'
  return statusColor[String(status).toLowerCase()] || 'var(--color-teal)'
}

/**
 * Verdict → colour, for the Impact page interval chips.
 * @param {'improved'|'worsened'|'stable'|'in_range'} verdict
 * @returns {string}
 */
export function verdictColor(verdict) {
  return statusColor[verdict] || '#94A3B8'
}

/**
 * Heatmap colour for a calendar day, based on the day's average meal score.
 * Null scores (active but no meals) fall back to a soft teal tint.
 * @param {number|null|undefined} score
 * @param {boolean} active
 * @returns {string}
 */
export function heatmapColor(score, active) {
  if (!active) return 'rgba(0,0,0,.06)'
  if (score == null) return 'rgba(19,168,158,.30)'
  return scoreColor(score)
}

/**
 * Given a score, return a translucent background + solid text pair
 * for pill/chip components. Matches the app's soft-badge look.
 * @param {number|null|undefined} score
 * @returns {{ bg: string, fg: string }}
 */
export function scoreBadge(score) {
  const fg = scoreColor(score)
  // 20-25% alpha hex suffix works in modern browsers
  return { bg: `${fg}33`, fg }
}