import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  Check,
  CheckCircle2,
  Moon,
  Droplets,
  Zap,
  Footprints,
  Sparkles,
  ArrowLeft,
} from 'lucide-react'
import { CheckinCard } from '../components/CheckinCard.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { TrendChart } from '../components/TrendChart.jsx'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
import {
  useAnswerCheckin,
  useCheckinLog,
  useSkipCheckin,
  useTodayCheckins,
} from '../hooks/useCheckins.js'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'

export default function Checkins() {
  const { data, isLoading, isError, error, refetch } = useTodayCheckins()
  const answer = useAnswerCheckin()
  const skip = useSkipCheckin()
  const toast = useToast()
  const [bubble, setBubble] = useState(null) // coach feedback text
  const [doneThisSession, setDoneThisSession] = useState(0)

  const pending = data?.pending || []
  const done = data?.done || []
  const current = pending[0]

  const handleAnswer = async (value) => {
    if (!current) return
    try {
      const res = await answer.mutateAsync({ id: current.id, answer: value })
      setDoneThisSession((n) => n + 1)
      if (res?.feedback) {
        setBubble(res.feedback)
        setTimeout(() => setBubble(null), 4200)
      }
      if (res?.profile) {
        // keep local copy in sync without blocking UI
        try {
          localStorage.setItem('hv_profile_cache', JSON.stringify(res.profile))
        } catch {}
      }
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  const handleSkip = async () => {
    if (!current) return
    try {
      await skip.mutateAsync(current.id)
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-4">
      <header className="flex items-center gap-3">
        <Link to="/" className="btn-ghost !px-2" aria-label="Back to home">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white">
            Check-in
          </h1>
          <p className="text-sm text-navy/55 dark:text-slate-400 mt-0.5">
            Two minutes a day keeps your coach sharp.
          </p>
        </div>
      </header>

      {isLoading && <SkeletonCard />}

      {isError && (
        <EmptyState
          icon={Activity}
          title="Couldn't load your check-ins"
          message={error?.message || 'Try again in a moment.'}
          action={
            <button className="btn-primary" onClick={refetch}>
              Try again
            </button>
          }
        />
      )}

      {/* Card stack */}
      {!isLoading && !isError && (
        <div className="relative">
          <AnimatePresence mode="popLayout">
            {current ? (
              <motion.div
                key={current.id}
                layout
                initial={{ opacity: 0, scale: 0.96, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, y: -40, transition: { duration: 0.22 } }}
              >
                <div className="text-xs font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400 mb-2">
                  Question {doneThisSession + 1} of{' '}
                  {pending.length + doneThisSession}
                </div>
                <CheckinCard
                  item={current}
                  onAnswer={handleAnswer}
                  onSkip={handleSkip}
                />
              </motion.div>
            ) : (
              <AllCaughtUp
                key="done"
                doneCount={done.length + doneThisSession}
              />
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Coach bubble (feedback) */}
      <AnimatePresence>
        {bubble && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed inset-x-4 bottom-24 md:left-1/2 md:-translate-x-1/2 md:max-w-md z-40"
            role="status"
          >
            <div className="relative bg-teal text-white rounded-2xl rounded-bl-sm p-3 shadow-lift">
              <div className="absolute -bottom-1.5 left-3 w-3 h-3 bg-teal rotate-45" />
              <div className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 mt-0.5 shrink-0" />
                <p className="text-sm font-medium leading-snug">{bubble}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Today's done list */}
      {done.length > 0 && (
        <section className="card p-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400 mb-2">
            Answered today
          </h2>
          <ul className="space-y-2">
            {done.map((d) => (
              <li key={d.id} className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="w-4 h-4 text-great shrink-0" />
                <span className="text-navy/70 dark:text-slate-300 flex-1 truncate">
                  {d.prompt}
                </span>
                <span className="text-xs text-navy/50 dark:text-slate-400 whitespace-nowrap">
                  {renderAnswer(d)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 14-day trends */}
      <TrendsPanel />
    </div>
  )
}

function renderAnswer(d) {
  if (d.answer == null) return '—'
  if (typeof d.answer === 'object') return JSON.stringify(d.answer)
  return String(d.answer)
}

function AllCaughtUp({ doneCount }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="card p-8 text-center space-y-3"
    >
      <div className="w-16 h-16 mx-auto rounded-3xl bg-great/15 text-great grid place-items-center">
        <Check className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-extrabold text-navy dark:text-white">
        All caught up 🎉
      </h2>
      <p className="text-sm text-navy/60 dark:text-slate-400 max-w-xs mx-auto">
        {doneCount > 0
          ? `You answered ${doneCount} question${doneCount > 1 ? 's' : ''} today. Your coach is smarter for it.`
          : 'No questions pending right now. Check back tomorrow.'}
      </p>
      <Link to="/" className="btn-primary inline-flex">
        Back to home
      </Link>
    </motion.div>
  )
}

/* ────────────── Trends panel ────────────── */

function TrendsPanel() {
  const { data, isLoading } = useCheckinLog(14)
  const parsed = useMemo(() => {
    if (!data) return null
    // Backend shape may be: { entries: [...] } or an array of {date, key, answer}
    const entries = Array.isArray(data) ? data : data.entries || data.log || []
    const byKey = new Map()
    for (const e of entries) {
      if (!e?.key) continue
      if (!byKey.has(e.key)) byKey.set(e.key, [])
      byKey.get(e.key).push({ date: e.date, value: num(e.answer) })
    }
    return byKey
  }, [data])

  const meta = [
    {
      key: 'sleep_hours',
      label: 'Sleep',
      unit: 'h',
      icon: Moon,
      color: '#6B7CFF',
    },
    { key: 'energy', label: 'Energy', unit: '/5', icon: Zap, color: '#F5A524' },
    {
      key: 'water_glasses',
      label: 'Water',
      unit: '',
      icon: Droplets,
      color: '#13A89E',
    },
    {
      key: 'minutes_active',
      label: 'Activity',
      unit: 'min',
      icon: Footprints,
      color: '#12A150',
    },
  ]

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
        Last 14 days
      </h2>

      {isLoading && <SkeletonCard />}

      {!isLoading && parsed && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {meta.map((m) => {
            const series = parsed.get(m.key) || []
            if (series.length < 2) return null
            const Icon = m.icon
            return (
              <div key={m.key} className="card p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="w-4 h-4" style={{ color: m.color }} />
                  <span className="text-xs font-bold uppercase tracking-wider text-navy/60 dark:text-slate-400">
                    {m.label}
                  </span>
                  <span className="ml-auto text-xs text-navy/50 dark:text-slate-400">
                    avg {avg(series.map((s) => s.value))}
                    {m.unit}
                  </span>
                </div>
                <TrendChart data={series} color={m.color} height={140} />
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function num(v) {
  if (v == null) return null
  if (typeof v === 'number') return v
  const n = parseFloat(String(v).match(/-?\d+(\.\d+)?/)?.[0])
  return Number.isNaN(n) ? null : n
}
function avg(arr) {
  const a = arr.filter((x) => x != null)
  if (!a.length) return 0
  return Math.round((a.reduce((s, v) => s + v, 0) / a.length) * 10) / 10
}
