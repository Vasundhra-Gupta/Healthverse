import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Camera,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Activity,
  Utensils,
  ArrowUpRight,
  ArrowDownRight,
  Stethoscope,
  MessageCircleHeart,
  FileText,
  AlertTriangle,
  Plus,
} from 'lucide-react'
import { useDashboard } from '../hooks/useDashboard.js'
import { ScoreRing } from '../components/ScoreRing.jsx'
import { CalorieRing } from '../components/CalorieRing.jsx'
import { StreakFlame } from '../components/StreakFlame.jsx'
import { NudgeCard } from '../components/NudgeCard.jsx'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { Page } from '../components/ui/Page.jsx'
import { getMealImageObjectUrl } from '../api/client.js'
import { itemFadeUp, listStagger } from '../lib/motion.js'
import { fmt, humanize, shortTime } from '../lib/format.js'
import { scoreColor } from '../lib/colors.js'

const MACROS = [
  { key: 'protein_g', label: 'Protein', color: '#12A150', goal: (t) => (t * 0.2) / 4 },
  { key: 'carbs_g', label: 'Carbs', color: '#13A89E', goal: (t) => (t * 0.5) / 4 },
  { key: 'fat_g', label: 'Fat', color: '#F5A524', goal: (t) => (t * 0.3) / 9 },
  { key: 'fiber_g', label: 'Fibre', color: '#7BC043', goal: () => 30 },
]

export default function Home() {
  const { data, isLoading, isError, error, refetch } = useDashboard()

  if (isLoading) return <HomeSkeleton />
  if (isError) return <HomeError error={error} retry={refetch} />
  if (!data) return null

  const {
    greeting,
    today = {},
    week = {},
    delta,
    streak = {},
    pending_checkins = 0,
    today_meals = [],
    lab_flags = [],
    nudges = [],
  } = data
  const macros = today.macros || {}
  const target = today.calorie_target || 2000

  return (
    <Page width="lg">
      <motion.div
        variants={listStagger}
        initial="initial"
        animate="enter"
        className="space-y-4"
      >
        {/* 1 · Greeting */}
        <motion.header variants={itemFadeUp} className="pt-1">
          <p className="section-title">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
          <h1 className="text-[26px] md:text-3xl font-extrabold text-navy dark:text-white tracking-tight mt-1">
            {greeting || 'Hi there'} 👋
          </h1>
        </motion.header>

        {/* 2 · Today hero */}
        <motion.section variants={itemFadeUp} className="card p-5 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-extrabold text-navy dark:text-white">Today</h2>
            <Link
              to="/meals"
              className="text-xs font-bold text-teal flex items-center gap-0.5"
            >
              All meals <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <CalorieRing eaten={today.calories || 0} target={target} />
            <div className="flex-1 w-full space-y-3">
              {MACROS.map((m) => {
                const goal = m.goal(target)
                const v = macros[m.key] || 0
                return (
                  <div key={m.key}>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-navy/65 dark:text-slate-300">{m.label}</span>
                      <span className="tabular-nums text-navy dark:text-white">
                        {fmt(v)}
                        <span className="text-navy/40 dark:text-slate-500 font-semibold">
                          {' '}
                          / {fmt(goal)} g
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/[.06] dark:bg-white/[.08] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (v / goal) * 100)}%` }}
                        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full"
                        style={{ background: m.color }}
                      />
                    </div>
                  </div>
                )
              })}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Mini
                  label="Meals today"
                  value={fmt(today.meals_logged ?? 0)}
                />
                <Mini
                  label="Avg meal score"
                  value={today.avg_score != null ? fmt(today.avg_score) : '—'}
                  color={today.avg_score != null ? scoreColor(today.avg_score) : undefined}
                />
              </div>
            </div>
          </div>
        </motion.section>

        {/* 3 · Quick actions */}
        <motion.div variants={itemFadeUp} className="grid grid-cols-4 gap-2">
          <Quick to="/meals/new" icon={Camera} label="Log meal" tone="bg-teal text-white shadow-glow" />
          <Quick
            to="/checkins"
            icon={Activity}
            label="Check-in"
            badge={pending_checkins}
            tone="bg-white dark:bg-white/[.06] text-teal"
          />
          <Quick to="/coach" icon={MessageCircleHeart} label="Ask coach" tone="bg-white dark:bg-white/[.06] text-teal" />
          <Quick to="/reports" icon={FileText} label="Reports" tone="bg-white dark:bg-white/[.06] text-teal" />
        </motion.div>

        {/* 4 · Nudges */}
        {nudges.length > 0 && <NudgeCarousel nudges={nudges} />}

        {/* 5 · Today's meals */}
        <motion.section variants={itemFadeUp}>
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="font-extrabold text-navy dark:text-white">
              Today's meals
            </h2>
            {today_meals.length > 0 && (
              <Link to="/meals" className="text-xs font-bold text-teal">
                View all
              </Link>
            )}
          </div>
          {today_meals.length === 0 ? (
            <Link
              to="/meals/new"
              className="card card-hover p-5 flex items-center gap-4 border-dashed !border-2 !border-teal/25"
            >
              <div className="w-12 h-12 rounded-2xl bg-teal/10 text-teal grid place-items-center">
                <Plus className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <div className="font-bold text-navy dark:text-white">
                  Nothing logged yet today
                </div>
                <div className="text-xs text-navy/55 dark:text-slate-400 mt-0.5">
                  Snap a photo, type “2 roti, dal” or pick from 180+ foods.
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-teal" />
            </Link>
          ) : (
            <div className="-mx-4 px-4 flex gap-3 overflow-x-auto scrollbar-none pb-1 snap-x">
              {today_meals.map((m) => (
                <MealChip key={m.id} meal={m} />
              ))}
            </div>
          )}
        </motion.section>

        {/* 6 · Health score + streak */}
        <motion.div variants={itemFadeUp} className="grid sm:grid-cols-2 gap-3">
          <Link to="/progress" className="card card-hover p-5 flex items-center gap-4">
            {week.score != null ? (
              <ScoreRing score={week.score} size={92} stroke={9} label={week.label || ''} />
            ) : (
              <div className="w-[92px] h-[92px] rounded-full border-4 border-dashed border-black/[.08] dark:border-white/[.1] grid place-items-center text-[10px] font-semibold text-navy/45 dark:text-slate-500 text-center px-3 shrink-0">
                Log to unlock
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="section-title">Health score</span>
                <DeltaChip delta={delta} />
              </div>
              <div className="text-lg font-extrabold mt-0.5 text-navy dark:text-white">
                {week.score != null ? week.label || 'This week' : 'No score yet'}
              </div>
              <div className="text-xs text-navy/55 dark:text-slate-400 mt-0.5">
                Nutrition, consistency, wellbeing →
              </div>
            </div>
          </Link>

          <Link to="/progress" className="card card-hover p-5">
            <div className="section-title mb-3">Streak</div>
            <StreakFlame
              current={streak.current ?? 0}
              longest={streak.longest}
              atRisk={!!streak.at_risk}
            />
          </Link>
        </motion.div>

        {/* 7 · Check-in prompt */}
        <motion.div variants={itemFadeUp}>
          {pending_checkins > 0 ? (
            <Link
              to="/checkins"
              className="card card-hover p-5 flex items-center gap-3 bg-gradient-to-br from-teal/[.07] to-transparent"
            >
              <div className="w-11 h-11 rounded-2xl bg-teal/15 grid place-items-center text-teal">
                <Activity className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="font-bold text-navy dark:text-white">
                  {pending_checkins} quick question{pending_checkins > 1 ? 's' : ''}
                </div>
                <div className="text-xs text-navy/60 dark:text-slate-400">
                  Takes under a minute. Helps your coach help you.
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-teal" />
            </Link>
          ) : (
            <div className="card p-5 flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-great/15 grid place-items-center text-great">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="font-bold text-navy dark:text-white">All caught up</div>
                <div className="text-xs text-navy/60 dark:text-slate-400">
                  No check-ins pending. Nice work.
                </div>
              </div>
            </div>
          )}
        </motion.div>

        {/* 8 · Lab flags */}
        {lab_flags.length > 0 && (
          <motion.section variants={itemFadeUp} className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-extrabold text-navy dark:text-white text-sm flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-teal" /> From your lab reports
              </h2>
              <Link to="/impact" className="text-xs font-bold text-teal">
                See impact
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {lab_flags.map((flag, i) => {
                const label = typeof flag === 'string' ? flag : flag.label || flag.name || String(flag)
                return (
                  <Link
                    key={i}
                    to="/impact"
                    className="chip bg-okay/10 text-[#b26b00] dark:text-okay border border-okay/25 hover:bg-okay/15"
                  >
                    <AlertTriangle className="w-3 h-3" /> {humanize(label)}
                  </Link>
                )
              })}
            </div>
          </motion.section>
        )}

        <p className="text-[11px] text-center text-navy/45 dark:text-slate-500 md:hidden pt-2">
          Educational information, not medical advice.
        </p>
      </motion.div>
    </Page>
  )
}

/* ─── pieces ─── */
function Quick({ to, icon: Icon, label, tone, badge }) {
  return (
    <Link to={to} className="flex flex-col items-center gap-1.5 group">
      <span
        className={`relative w-full aspect-square max-w-[72px] rounded-2xl grid place-items-center border border-black/[.04] dark:border-white/[.06] shadow-soft transition group-active:scale-95 ${tone}`}
      >
        <Icon className="w-6 h-6" />
        {badge > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-needs text-white text-[10px] font-extrabold grid place-items-center ring-2 ring-mint dark:ring-ink">
            {badge}
          </span>
        )}
      </span>
      <span className="text-[11px] font-bold text-navy/70 dark:text-slate-300">
        {label}
      </span>
    </Link>
  )
}

function Mini({ label, value, color }) {
  return (
    <div className="tile p-3">
      <div className="text-[10px] font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
        {label}
      </div>
      <div
        className="text-lg font-extrabold tabular-nums leading-tight mt-0.5 text-navy dark:text-white"
        style={color ? { color } : undefined}
      >
        {value}
      </div>
    </div>
  )
}

function DeltaChip({ delta }) {
  if (delta == null || delta === 0) return null
  const up = delta > 0
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`chip ${up ? 'bg-great/10 text-great' : 'bg-needs/10 text-needs'}`}>
      <Icon className="w-3 h-3" />
      {up ? '+' : ''}
      {fmt(delta, 1)}
    </span>
  )
}

function NudgeCarousel({ nudges }) {
  const trackRef = useRef(null)
  const [idx, setIdx] = useState(0)
  const n = nudges.length

  const go = (dir) => {
    const next = Math.max(0, Math.min(n - 1, idx + dir))
    setIdx(next)
    const el = trackRef.current?.children[next]
    el?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' })
  }

  return (
    <motion.section variants={itemFadeUp}>
      <div
        ref={trackRef}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none"
        onScroll={(e) => {
          const el = e.currentTarget
          const w = el.firstElementChild?.clientWidth || el.clientWidth
          setIdx(Math.min(n - 1, Math.round(el.scrollLeft / (w + 12))))
        }}
      >
        {nudges.map((nud, i) => (
          <div key={nud.id || i} className={`snap-start shrink-0 ${n > 1 ? 'w-[88%] sm:w-[70%]' : 'w-full'}`}>
            <NudgeCard nudge={nud} />
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="flex items-center justify-center gap-3 mt-2">
          <button
            onClick={() => go(-1)}
            disabled={idx === 0}
            className="btn-ghost btn-icon !w-8 !h-8"
            aria-label="Previous nudge"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex gap-1.5">
            {nudges.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === idx ? 'bg-teal w-4' : 'bg-black/10 dark:bg-white/20 w-1.5'}`}
              />
            ))}
          </div>
          <button
            onClick={() => go(1)}
            disabled={idx === n - 1}
            className="btn-ghost btn-icon !w-8 !h-8"
            aria-label="Next nudge"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </motion.section>
  )
}

function MealChip({ meal }) {
  const [img, setImg] = useState(null)
  useEffect(() => {
    if (!meal?.has_image) return
    let alive = true
    getMealImageObjectUrl(meal.id)
      .then((u) => alive && setImg(u))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [meal?.id, meal?.has_image])

  return (
    <Link
      to={`/meals/${meal.id}`}
      className="snap-start shrink-0 w-44 card card-hover overflow-hidden"
    >
      <div className="relative h-24 bg-gradient-to-br from-teal-50 to-teal-100 dark:from-white/[.04] dark:to-white/[.08] grid place-items-center">
        {img ? (
          <img src={img} alt={meal.name || 'Meal'} className="w-full h-full object-cover" />
        ) : (
          <Utensils className="w-7 h-7 text-teal/50" />
        )}
        {meal.score != null && (
          <span
            className="absolute top-2 right-2 rounded-full px-2 py-0.5 text-[11px] font-extrabold text-white shadow"
            style={{ background: scoreColor(meal.score) }}
          >
            {meal.score}
          </span>
        )}
      </div>
      <div className="p-3">
        <div className="font-bold text-sm text-navy dark:text-white truncate">
          {meal.name || 'Meal'}
        </div>
        <div className="text-[11px] text-navy/55 dark:text-slate-400 mt-0.5 capitalize">
          {meal.meal_type} · {shortTime(meal.created_at)} ·{' '}
          {fmt(meal.totals?.calories)} kcal
        </div>
      </div>
    </Link>
  )
}

function HomeSkeleton() {
  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-4">
      <div className="skeleton h-4 w-40" />
      <div className="skeleton h-8 w-60" />
      <div className="skeleton h-56 w-full rounded-2xl" />
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton aspect-square rounded-2xl" />
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  )
}

function HomeError({ error, retry }) {
  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6">
      <EmptyState
        icon={Stethoscope}
        title="Couldn't reach your coach"
        message={error?.message || 'Check your connection and try again.'}
        action={
          <button className="btn-primary" onClick={() => retry()}>
            Try again
          </button>
        }
      />
    </div>
  )
}
