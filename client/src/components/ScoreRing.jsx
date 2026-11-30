import { useEffect, useState } from 'react'
import { animate, useMotionValue } from 'framer-motion'
import { scoreColor } from '../lib/colors.js'

export function ScoreRing({ score = 0, size = 140, stroke = 12, label, sublabel }) {
  const [display, setDisplay] = useState(0)
  const mv = useMotionValue(0)
  const r = (size - stroke) / 2
  const C = 2 * Math.PI * r
  const color = scoreColor(score)

  useEffect(() => {
    const controls = animate(mv, score, { duration: 1.1, ease: [0.22, 1, 0.36, 1] })
    const unsub = mv.on('change', (v) => setDisplay(Math.round(v)))
    return () => { controls.stop(); unsub() }
  }, [score, mv])

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 block">
        <circle
          cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke}
          className="text-black/[.06] dark:text-white/[.08]" fill="none"
          stroke="currentColor"
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          style={{ strokeDasharray: C, strokeDashoffset: C - (C * display / 100) }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center px-2">
        <div className="text-center leading-none">
          <div className="font-extrabold tabular-nums" style={{ color, fontSize: size * 0.26 }}>
            {display}
          </div>
          {label && (
            <div className="font-semibold text-navy/70 dark:text-slate-300 mt-1 truncate"
                 style={{ fontSize: size * 0.085 }}>
              {label}
            </div>
          )}
          {sublabel && (
            <div className="text-navy/45 dark:text-slate-400 mt-0.5 truncate"
                 style={{ fontSize: size * 0.075 }}>
              {sublabel}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}