import { useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Camera,
  ChevronRight,
  Sparkles,
  Activity,
  Utensils,
  ArrowUpRight,
  ArrowDownRight,
  Stethoscope,
  Loader2,
  Flame,
  ChevronLeft,
} from 'lucide-react'
import { useDashboard } from '../hooks/useDashboard.js'
import { ScoreRing } from '../components/ScoreRing.jsx'
import { StreakFlame } from '../components/StreakFlame.jsx'
import { NudgeCard } from '../components/NudgeCard.jsx'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { getMealImageObjectUrl } from '../api/client.js'
import { useEffect, useState } from 'react'
import { itemFadeUp, listStagger } from '../lib/motion.js'
import { fmt } from '../lib/format.js'
import { scoreColor } from '../lib/colors.js'
import { Page } from '../components/ui/Page.jsx'
import { PageHeader } from '../components/ui/PageHeader.jsx'

export default function Home() {
  const { data, isLoading, isError, error, refetch } = useDashboard()

  if (isLoading) return <HomeSkeleton />
  if (isError) return <HomeError error={error} retry={refetch} />
  if (!data) return null

  const {
    greeting,
    today = {},
    week = {},
    streak = {},
    pending_checkins,
    latest_meal,
    lab_flags = [],
    nudges = [],
  } = data

  return (
    <motion.div variants={listStagger} initial="initial" animate="enter">
      <Page width="lg" className="pt-4!">
        <PageHeader
          title={greeting || 'Hi there'}
          subtitle={new Date().toLocaleDateString('en-IN', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
          action={
            <Link
              to="/reports"
              className="w-10 h-10 rounded-full grid place-items-center bg-white dark:bg-white/[.06] border border-black/[.04] dark:border-white/[.08] text-teal hover:bg-teal/5"
              aria-label="Reports"
            >
              <Stethoscope className="w-5 h-5" />
            </Link>
          }
        />
        {/* 1 · Greeting */}
        <motion.header
          variants={itemFadeUp}
          className="flex items-start justify-between gap-3"
        >
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white">
              {greeting || 'Hi there'}
            </h1>
            <p className="text-sm text-navy/55 dark:text-slate-400 mt-0.5">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
          <Link to="/reports" className="btn-ghost !px-3" aria-label="Reports">
            <Stethoscope className="w-5 h-5 text-teal" />
          </Link>
        </motion.header>

        {/* 2 · Nudge carousel */}
        {nudges.length > 0 && <NudgeCarousel nudges={nudges} />}

        {/* 3 · Today ring + macros */}
        <motion.section variants={itemFadeUp} className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-navy dark:text-white">Today</h2>
            <Link
              to="/meals"
              className="text-xs font-semibold text-teal flex items-center gap-0.5"
            >
              All meals <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <ScoreRing
              score={
                today.calorie_target
                  ? Math.min(
                      100,
                      Math.round((today.calories / today.calorie_target) * 100),
                    )
                  : 0
              }
              size={132}
              stroke={11}
              label={`${fmt(today.calories || 0)}/${fmt(today.calorie_target || 0)}`}
              sublabel="kcal today"
            />
            <div className="flex-1 w-full grid grid-cols-2 gap-2.5">
              <Macro
                label="Remaining"
                value={
                  today.remaining != null ? `${fmt(today.remaining)} kcal` : '—'
                }
                tone="teal"
              />
              <Macro
                label="Avg score"
                value={today.avg_score != null ? fmt(today.avg_score) : '—'}
                tone={today.avg_score != null ? 'great' : 'mute'}
              />
              <Macro label="Meals today" value={fmt(today.meals_logged ?? 0)} />
              <Macro
                label="Streak"
                value={`${streak.current ?? 0} d`}
                tone={(streak.current ?? 0) > 0 ? 'okay' : 'mute'}
              />
            </div>
          </div>
        </motion.section>

        {/* 4 · Health score */}
        <motion.section variants={itemFadeUp}>
          <Link
            to="/progress"
            className="card p-5 flex items-center gap-4 hover:shadow-lift transition"
          >
            <div className="relative">
              {week.score != null ? (
                <ScoreRing
                  score={week.score}
                  size={96}
                  stroke={10}
                  label={week.label || ''}
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-black/[.05] dark:bg-white/[.06] grid place-items-center text-xs text-navy/50 dark:text-slate-400 text-center px-3">
                  Log a meal to get your first score
                </div>
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
                  Health score
                </span>
                {week.delta != null && <DeltaChip delta={week.delta} />}
              </div>
              <div className="text-lg font-extrabold mt-0.5 text-navy dark:text-white">
                {week.score != null
                  ? week.label || 'This week'
                  : 'No score yet'}
              </div>
              <div className="text-xs text-navy/55 dark:text-slate-400 mt-0.5">
                See components & history →
              </div>
            </div>
          </Link>
        </motion.section>

        {/* 5 · Streak + 6 · Check-in prompt */}
        <motion.div variants={itemFadeUp} className="grid sm:grid-cols-2 gap-3">
          <div className="card p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400 mb-2">
              Streak
            </div>
            <StreakFlame
              current={streak.current ?? 0}
              longest={streak.longest}
              atRisk={!!streak.at_risk}
            />
          </div>

          {pending_checkins > 0 ? (
            <Link
              to="/checkins"
              className="card p-5 flex items-center gap-3 bg-gradient-to-br from-teal/5 to-teal/0 hover:shadow-lift transition"
            >
              <div className="w-11 h-11 rounded-2xl bg-teal/15 grid place-items-center text-teal">
                <Activity className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="font-bold text-navy dark:text-white">
                  {pending_checkins} quick question
                  {pending_checkins > 1 ? 's' : ''}
                </div>
                <div className="text-xs text-navy/60 dark:text-slate-400">
                  Takes under a minute. Helps us coach you.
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
                <div className="font-bold text-navy dark:text-white">
                  All caught up
                </div>
                <div className="text-xs text-navy/60 dark:text-slate-400">
                  We'll check in tomorrow.
                </div>
              </div>
            </div>
          )}
        </motion.div>

        {/* 7 · Latest meal */}
        {latest_meal && (
          <motion.section variants={itemFadeUp}>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-bold text-navy dark:text-white">
                Latest meal
              </h2>
              <Link to="/meals" className="text-xs font-semibold text-teal">
                View all
              </Link>
            </div>
            <LatestMealCard meal={latest_meal} />
          </motion.section>
        )}

        {/* 8 · Lab flags */}
        {lab_flags.length > 0 && (
          <motion.section variants={itemFadeUp} className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-bold text-navy dark:text-white text-sm">
                Lab flags
              </h2>
              <Link to="/impact" className="text-xs font-semibold text-teal">
                See impact
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {lab_flags.map((flag, i) => {
                const label =
                  typeof flag === 'string'
                    ? flag
                    : flag.label || flag.name || String(flag)
                return (
                  <Link
                    key={i}
                    to="/impact"
                    className="chip bg-okay/10 text-okay border border-okay/20 hover:bg-okay/15"
                  >
                    ⚠️ {label.replace(/_/g, ' ')}
                  </Link>
                )
              })}
            </div>
          </motion.section>
        )}

        {/* 9 · FAB (mobile only) */}
        <Link
          to="/meals/new"
          aria-label="Log a meal"
          className="md:hidden fixed bottom-[calc(env(safe-area-inset-bottom)+88px)] right-5 z-40 w-16 h-16 rounded-full bg-teal text-white shadow-lift grid place-items-center active:scale-95 transition"
        >
          <Camera className="w-7 h-7" />
        </Link>
      </Page>
    </motion.div>
  )
}

/* ─── Nudge carousel ─── */
function NudgeCarousel({ nudges }) {
  const trackRef = useRef(null)
  const [idx, setIdx] = useState(0)
  const n = nudges.length

  const go = (dir) => {
    const next = Math.max(0, Math.min(n - 1, idx + dir))
    setIdx(next)
    trackRef.current?.children[next]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    })
  }

  return (
    <motion.section variants={itemFadeUp}>
      <div className="relative">
        <div
          ref={trackRef}
          className="flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-1"
          style={{ scrollbarWidth: 'none' }}
          onScroll={(e) => {
            const w = e.currentTarget.clientWidth
            setIdx(Math.round(e.currentTarget.scrollLeft / (w * 0.9)))
          }}
        >
          {nudges.map((nud, i) => (
            <div key={i} className="snap-center shrink-0 w-[92%] sm:w-[80%]">
              <NudgeCard nudge={nud} />
            </div>
          ))}
        </div>
        {n > 1 && (
          <div className="flex items-center justify-between mt-2">
            <button
              onClick={() => go(-1)}
              disabled={idx === 0}
              className="btn-ghost !p-1.5 disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex gap-1.5">
              {nudges.map((_, i) => (
                <span
                  key={i}
                  className={`w-1.5 h-1.5 rounded-full transition ${i === idx ? 'bg-teal w-4' : 'bg-black/10 dark:bg-white/20'}`}
                />
              ))}
            </div>
            <button
              onClick={() => go(1)}
              disabled={idx === n - 1}
              className="btn-ghost !p-1.5 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </motion.section>
  )
}

/* ─── Latest meal ─── */
function LatestMealCard({ meal }) {
  const [img, setImg] = useState(null)
  useEffect(() => {
    if (!meal?.has_image) return
    getMealImageObjectUrl(meal.id)
      .then(setImg)
      .catch(() => {})
  }, [meal?.id])

  return (
    <Link
      to={`/meals/${meal.id}`}
      className="card overflow-hidden flex items-center gap-3 hover:shadow-lift transition"
    >
      <div className="w-24 h-24 bg-black/[.05] dark:bg-white/[.06] shrink-0 grid place-items-center overflow-hidden">
        {img ? (
          <img
            src={img}
            alt={meal.name || 'Meal'}
            className="w-full h-full object-cover"
          />
        ) : (
          <Utensils className="w-6 h-6 text-navy/30" />
        )}
      </div>
      <div className="flex-1 min-w-0 p-3">
        <div className="flex items-center gap-2">
          <div className="font-bold text-sm text-navy dark:text-white truncate">
            {meal.name || 'Meal'}
          </div>
          {meal.score != null && (
            <span
              className="chip shrink-0"
              style={{
                backgroundColor: `${scoreColor(meal.score)}20`,
                color: scoreColor(meal.score),
              }}
            >
              {meal.score}
            </span>
          )}
        </div>
        <div className="text-xs text-navy/55 dark:text-slate-400 mt-0.5 capitalize">
          {meal.meal_type || 'meal'} ·{' '}
          {meal.created_at
            ? new Date(meal.created_at).toLocaleTimeString('en-IN', {
                hour: 'numeric',
                minute: '2-digit',
              })
            : ''}
        </div>
        <div className="text-xs text-teal font-semibold mt-1">
          See breakdown →
        </div>
      </div>
      <ChevronRight className="w-5 h-5 text-navy/30 mr-3" />
    </Link>
  )
}

/* ─── misc ─── */
function Macro({ label, value, tone = 'navy' }) {
  const color =
    tone === 'teal'
      ? 'text-teal'
      : tone === 'great'
        ? 'text-great'
        : tone === 'okay'
          ? 'text-okay'
          : tone === 'mute'
            ? 'text-navy/40 dark:text-slate-500'
            : 'text-navy dark:text-white'
  return (
    <div className="rounded-xl bg-black/[.03] dark:bg-white/[.04] p-3 min-h-[68px] flex flex-col justify-between">
      <div className="text-[10px] font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400 truncate">
        {label}
      </div>
      <div
        className={`text-base font-extrabold tabular-nums leading-none truncate ${color}`}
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
    <span
      className={`chip ${up ? 'bg-great/10 text-great' : 'bg-needs/10 text-needs'}`}
    >
      <Icon className="w-3 h-3" /> {up ? '+' : ''}
      {delta}
    </span>
  )
}

function HomeSkeleton() {
  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4">
      <div className="skeleton h-8 w-48" />
      <div className="skeleton h-32 w-full rounded-2xl" />
      <SkeletonCard />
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
          <button className="btn-primary" onClick={retry}>
            Try again
          </button>
        }
      />
    </div>
  )
}
