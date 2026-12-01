import { statusColor } from '../lib/colors.js'

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v))

export function RangeBar({ value, low, high, unit = '', status }) {
  const v = Number(value)
  const lo = num(low)
  const hi = num(high)
  // Show a bit of space outside the healthy band so the dot isn't glued to the edge
  const bandLo = lo ?? 0
  const bandHi = hi ?? Math.max(v, bandLo) * 1.2 + 1
  const pad = Math.max((bandHi - bandLo) * 0.35, 1)
  const min = Math.min(bandLo - (lo ? pad : 0), v)
  const max = Math.max(bandHi + pad, v)
  const span = Math.max(max - min, 1)
  const at = (x) => `${((x - min) / span) * 100}%`
  const color = statusColor[status] || 'var(--color-teal)'
  return (
    <div className="space-y-1.5">
      <div className="relative h-3 rounded-full bg-black/[.06] dark:bg-white/[.08]">
        <div
          className="absolute inset-y-0 rounded-full bg-great/25"
          style={{ left: at(bandLo), width: `${((bandHi - bandLo) / span) * 100}%` }}
        />
        <div
          className="absolute -translate-x-1/2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white dark:border-ink-card shadow"
          style={{ left: at(Math.min(Math.max(v, min), max)), background: color }}
        />
      </div>
      <div className="flex justify-between text-[11px] text-navy/50 dark:text-slate-400 tabular-nums">
        <span>{lo != null ? `low ${lo}` : ''}</span>
        <span className="font-bold text-navy dark:text-slate-100">
          {Number.isFinite(v) ? v : '—'} {unit}
        </span>
        <span>{hi != null ? `high ${hi}` : ''}</span>
      </div>
    </div>
  )
}
