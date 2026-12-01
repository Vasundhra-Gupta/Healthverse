// src/components/BadgeGrid.jsx
import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  Award,
  Lock,
  Utensils,
  ChefHat,
  Flame,
  Crown,
  Leaf,
  Moon,
  Droplets,
  FileText,
  TrendingUp,
} from 'lucide-react'

const BADGE_ICONS = {
  utensils: Utensils,
  chef: ChefHat,
  flame: Flame,
  crown: Crown,
  leaf: Leaf,
  moon: Moon,
  droplets: Droplets,
  file: FileText,
  trending: TrendingUp,
}

function useConfetti() {
  return (target) => {
    if (!target) return
    const rect = target.getBoundingClientRect()
    const dots = 24
    for (let i = 0; i < dots; i++) {
      const el = document.createElement('div')
      el.style.cssText = `position:fixed;left:${rect.left + rect.width / 2}px;top:${rect.top + rect.height / 2}px;width:6px;height:6px;border-radius:50%;pointer-events:none;z-index:80;background:${['#13A89E', '#12A150', '#7BC043', '#F5A524', '#EF6A4C'][i % 5]};`
      document.body.appendChild(el)
      const angle = (Math.PI * 2 * i) / dots
      const dist = 40 + Math.random() * 50
      requestAnimationFrame(() => {
        el.animate(
          [
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            {
              transform: `translate(${Math.cos(angle) * dist}px,${Math.sin(angle) * dist}px) scale(0.2)`,
              opacity: 0,
            },
          ],
          {
            duration: 800 + Math.random() * 300,
            easing: 'cubic-bezier(.2,.8,.3,1)',
          },
        ).onfinish = () => el.remove()
      })
    }
  }
}

export function BadgeGrid({ badges = [] }) {
  const confetti = useConfetti()
  const prevEarned = useRef(null)
  if (prevEarned.current === null) {
    try {
      prevEarned.current = JSON.parse(localStorage.getItem('hv_badges') || '[]')
    } catch {
      prevEarned.current = []
    }
  }

  useEffect(() => {
    const nowEarned = badges.filter((b) => b.earned).map((b) => b.id)
    const newly = nowEarned.filter((id) => !prevEarned.current.includes(id))
    if (newly.length) {
      newly.forEach((id) => {
        const el = document.querySelector(`[data-badge-id="${id}"]`)
        if (el) confetti(el)
      })
    }
    prevEarned.current = nowEarned
    try {
      localStorage.setItem('hv_badges', JSON.stringify(nowEarned))
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [badges])

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {badges.map((b, i) => {
        const Icon = BADGE_ICONS[b.icon] || Award
        const [have, need] = String(b.progress || '0/1').split('/').map(Number)
        const pctDone = need ? Math.min(100, (have / need) * 100) : 0
        return (
        <motion.div
          key={b.id}
          data-badge-id={b.id}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1, transition: { delay: 0.03 * i } }}
          className={`card p-4 flex flex-col items-center text-center ${
            b.earned ? '' : 'opacity-75'
          }`}
        >
          <div
            className={`w-12 h-12 rounded-2xl grid place-items-center mb-2 ${
              b.earned
                ? 'bg-gradient-to-br from-teal to-teal-600 text-white'
                : 'bg-black/[.06] dark:bg-white/[.08] text-navy/40 dark:text-slate-500'
            }`}
          >
            {b.earned ? (
              <Icon className="w-6 h-6" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
          </div>
          <div className="font-bold text-sm text-navy dark:text-white">{b.title}</div>
          <div className="text-xs text-navy/60 dark:text-slate-400 mt-1">
            {b.description}
          </div>
          {!b.earned && b.progress != null && (
            <div className="w-full mt-2">
              <div className="h-1.5 rounded-full bg-black/[.06] dark:bg-white/[.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal"
                  style={{ width: `${pctDone}%` }}
                />
              </div>
              <div className="text-[10px] font-bold text-teal mt-1">
                {b.progress}
              </div>
            </div>
          )}
        </motion.div>
        )
      })}
    </div>
  )
}
