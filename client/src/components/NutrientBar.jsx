import { motion } from 'framer-motion'

export function NutrientBar({
  label,
  value,
  unit = 'g',
  max,
  color = 'var(--color-teal)',
  suffix,
}) {
  const pct = max ? Math.min(100, (value / max) * 100) : 60
  const num = value != null ? Number(value).toFixed(value < 10 ? 1 : 0) : '—'
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-navy/70 dark:text-slate-300 truncate">
          {label}
        </span>
        <span className="font-bold text-navy dark:text-white tabular-nums whitespace-nowrap">
          {num}
          <span className="text-[10px] font-medium text-navy/50 dark:text-slate-400 ml-0.5">
            {suffix || unit}
          </span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-black/[.06] dark:bg-white/[.08] overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full"
          style={{ background: color }}
        />
      </div>
    </div>
  )
}
