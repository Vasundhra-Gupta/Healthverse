import { motion } from 'framer-motion'
import { ArrowUpRight, ArrowDownRight } from 'lucide-react'

export function ReasonList({ reasons = [] }) {
  return (
    <ul className="space-y-2">
      {reasons.map((r, i) => {
        const positive = (r.delta ?? 0) >= 0
        const Icon = positive ? ArrowUpRight : ArrowDownRight
        return (
          <motion.li
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.06 * i } }}
            className={`rounded-2xl p-3 flex items-start gap-3 border ${
              positive
                ? 'bg-great/[.07] border-great/20'
                : 'bg-needs/[.07] border-needs/20'
            }`}
          >
            <div className={`w-7 h-7 rounded-xl grid place-items-center ${positive ? 'bg-great/15 text-great' : 'bg-needs/15 text-needs'}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm">{r.label}</span>
                <span className={`text-xs font-bold ${positive ? 'text-great' : 'text-needs'}`}>
                  {positive ? '+' : ''}{r.delta}
                </span>
              </div>
              {r.reason && <p className="text-xs text-navy/70 dark:text-slate-400 mt-0.5">{r.reason}</p>}
            </div>
          </motion.li>
        )
      })}
    </ul>
  )
}