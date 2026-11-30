import { motion } from 'framer-motion'
import { ShieldAlert, HeartHandshake, ShieldCheck } from 'lucide-react'

export function SafetyAlert({ level, reply }) {
  if (level === 'emergency') {
    return (
      <motion.div
        role="alert"
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-2xl border-2 border-danger bg-danger/5 p-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-danger/15 grid place-items-center text-danger shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-extrabold text-danger">
              This could be an emergency
            </h3>
            <div className="text-sm mt-1 text-navy dark:text-slate-200 whitespace-pre-line">
              {reply}
            </div>
            <a
              href="tel:112"
              className="btn mt-3 bg-danger text-white w-full sm:w-auto"
            >
              Call 112
            </a>
          </div>
        </div>
      </motion.div>
    )
  }
  if (level === 'crisis') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="rounded-2xl border-2 border-okay/60 bg-okay/[.06] p-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-okay/15 grid place-items-center text-okay shrink-0">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-extrabold text-okay">
              You're not alone
            </h3>
            <div className="text-sm mt-1 whitespace-pre-line">{reply}</div>
            <a
              href="tel:14416"
              className="btn mt-3 bg-okay text-white w-full sm:w-auto"
            >
              Call 14416
            </a>
          </div>
        </div>
      </motion.div>
    )
  }
  if (level === 'filtered') {
    return (
      <div
        title="Medication advice was removed. Please ask your doctor."
        className="chip bg-navy/5 dark:bg-white/5 text-navy/60 dark:text-slate-300"
      >
        <ShieldCheck className="w-3 h-3" /> Safety-checked
      </div>
    )
  }
  return null
}
