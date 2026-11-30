import { motion } from 'framer-motion'
export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-8 text-center flex flex-col items-center gap-3"
    >
      <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal/10 grid place-items-center">
        {Icon ? <Icon className="w-7 h-7 text-teal" /> : null}
      </div>
      <h3 className="text-lg font-bold text-navy dark:text-slate-100">
        {title}
      </h3>
      {message && (
        <p className="text-sm text-navy/60 dark:text-slate-400 max-w-xs">
          {message}
        </p>
      )}
      {action}
    </motion.div>
  )
}
