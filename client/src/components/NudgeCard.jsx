import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'

export function NudgeCard({ nudge }) {
  const nav = useNavigate()
  if (!nudge) return null
  return (
    <motion.div
      whileHover={{ y: -2 }}
      className="relative overflow-hidden rounded-[1.25rem] p-5 hero-gradient text-white shadow-lift h-full"
    >
      <Sparkles className="absolute -top-3 -right-3 w-20 h-20 opacity-20" />
      <div className="text-[11px] font-extrabold uppercase tracking-wider opacity-85">
        A nudge from your coach
      </div>
      <h3 className="text-lg font-extrabold mt-1">{nudge.title}</h3>
      <p className="text-sm text-white/90 mt-1">{nudge.message}</p>
      {nudge.cta && (
        <button
          onClick={() => nav(nudge.cta.route)}
          className="mt-3 inline-flex items-center gap-1 rounded-xl bg-white text-teal-700 hover:bg-white/90 px-3.5 py-2 text-sm font-bold shadow-soft"
        >
          {nudge.cta.label} <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </motion.div>
  )
}
