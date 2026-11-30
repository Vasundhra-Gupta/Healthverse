import { statusColor } from '../lib/colors.js'

export function RangeBar({ value, low, high, unit = '', status }) {
  const min = low ?? 0
  const max = high ?? Math.max(value, min) * 1.6
  const span = Math.max(max - min, 1)
  const clamped = Math.min(Math.max(value, min), max)
  const pct = ((clamped - min) / span) * 100
  const color = statusColor[status] || 'var(--color-teal)'
  return (
    <div className="space-y-1">
      <div className="relative h-3 rounded-full bg-black/[.06] dark:bg-white/[.08] overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-great/20"
          style={{ width: `${((low - min) / span) * 100}%` }}
        />
        <div
          className="absolute inset-y-0 bg-great/25"
          style={{
            left: `${((low - min) / span) * 100}%`,
            width: `${((high - low) / span) * 100}%`,
          }}
        />
        <div
          className="absolute -translate-x-1/2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white shadow"
          style={{ left: `${pct}%`, background: color }}
        />
      </div>
      <div className="flex justify-between text-[11px] text-navy/50 dark:text-slate-400">
        <span>
          {low}
          {unit}
        </span>
        <span className="font-semibold text-navy dark:text-slate-100">
          {value}
          {unit}
        </span>
        <span>
          {high}
          {unit}
        </span>
      </div>
    </div>
  )
}
