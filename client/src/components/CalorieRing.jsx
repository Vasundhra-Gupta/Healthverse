import { useEffect, useState } from 'react'
import { animate, useMotionValue } from 'framer-motion'
import { calorieColor } from '../lib/colors.js'
import { fmt } from '../lib/format.js'

/** Calories eaten vs target. Colour reflects how close you are, not a "score". */
export function CalorieRing({ eaten = 0, target = 2000, size = 150, stroke = 13 }) {
  const ratio = target ? eaten / target : 0
  const [display, setDisplay] = useState(0)
  const mv = useMotionValue(0)
  const r = (size - stroke) / 2
  const C = 2 * Math.PI * r
  const color = calorieColor(eaten, target)
  const over = ratio > 1

  useEffect(() => {
    const controls = animate(mv, Math.min(ratio, 1), {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
    })
    const unsub = mv.on('change', (v) => setDisplay(v))
    return () => {
      controls.stop()
      unsub()
    }
  }, [ratio, mv])

  const left = Math.round(target - eaten)
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 block">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className="text-black/[.06] dark:text-white/[.08]"
          stroke="currentColor"
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          style={{ strokeDasharray: C, strokeDashoffset: C - C * display }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center px-3">
        <div className="leading-none">
          <div
            className="font-extrabold tabular-nums text-navy dark:text-white"
            style={{ fontSize: size * 0.2 }}
          >
            {fmt(Math.abs(left))}
          </div>
          <div
            className="font-bold mt-1"
            style={{ fontSize: size * 0.08, color: over ? '#EF6A4C' : undefined }}
          >
            <span className={over ? '' : 'text-navy/55 dark:text-slate-400'}>
              {over ? 'kcal over' : 'kcal left'}
            </span>
          </div>
          <div
            className="text-navy/40 dark:text-slate-500 mt-1 tabular-nums"
            style={{ fontSize: size * 0.07 }}
          >
            {fmt(eaten)} / {fmt(target)}
          </div>
        </div>
      </div>
    </div>
  )
}
