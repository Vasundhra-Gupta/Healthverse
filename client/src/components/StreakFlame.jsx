import { motion } from 'framer-motion'
import { Flame } from 'lucide-react'

export function StreakFlame({ current = 0, longest, atRisk = false }) {
  return (
    <div className="flex items-center gap-3">
      <motion.div
        animate={atRisk ? { x: [0, -3, 3, -3, 0] } : { scale: [1, 1.06, 1] }}
        transition={{
          duration: atRisk ? 0.6 : 2.4,
          repeat: Infinity,
          repeatDelay: 1,
        }}
        className={`w-12 h-12 rounded-2xl grid place-items-center ${
          atRisk ? 'bg-needs/15' : 'bg-okay/15'
        }`}
      >
        <Flame className={atRisk ? 'text-needs' : 'text-okay'} />
      </motion.div>
      <div>
        <div className="text-2xl font-extrabold leading-none">
          {current}
          <span className="text-sm font-semibold text-navy/50 dark:text-slate-400 ml-1">
            day streak
          </span>
        </div>
        {longest != null && (
          <div className="text-xs text-navy/60 dark:text-slate-400">
            Best: {longest} days
          </div>
        )}
        {atRisk && (
          <div className="text-xs font-semibold text-needs">
            Log something today to keep it
          </div>
        )}
      </div>
    </div>
  )
}
