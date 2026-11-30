import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'

export function NudgeCard({ nudge }) {
  const nav = useNavigate()
  if (!nudge) return null
  return (
    <motion.div
      whileHover={{ y: -2 }}
      className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-teal to-teal-600 text-white shadow-lift"
    >
      <Sparkles className="absolute -top-3 -right-3 w-20 h-20 opacity-20" />
      <div className="text-xs font-semibold uppercase tracking-wide opacity-80">
        A nudge from your coach
      </div>
      <h3 className="text-lg font-extrabold mt-1">{nudge.title}</h3>
      <p className="text-sm text-white/90 mt-1">{nudge.message}</p>
      {nudge.cta && (
        <button
          onClick={() => nav(nudge.cta.route)}
          className="mt-3 inline-flex items-center gap-1 rounded-xl bg-white/15 hover:bg-white/25 px-3 py-2 text-sm font-semibold"
        >
          {nudge.cta.label} <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </motion.div>
  )
}
