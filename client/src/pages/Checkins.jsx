import { useEffect, useMemo, useRef, useState } from 'react'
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
import { Page } from '../components/ui/Page.jsx'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { humanize, shortDate } from '../lib/format.js'

export default function Checkins() {
  const { data, isLoading, isError, error, refetch } = useTodayCheckins()
  const answer = useAnswerCheckin()
  const skip = useSkipCheckin()
  const toast = useToast()
  const [bubble, setBubble] = useState(null) // coach feedback text
  const [doneThisSession, setDoneThisSession] = useState(0)
  const bubbleTimer = useRef(null)
  useEffect(() => () => clearTimeout(bubbleTimer.current), [])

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
        clearTimeout(bubbleTimer.current)
        bubbleTimer.current = setTimeout(() => setBubble(null), 4500)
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
    <Page>
      <PageHeader
        back
        backTo="/"
        title="Check-in"
        subtitle="Two minutes a day keeps your coach sharp."
      />

      {isLoading && <SkeletonCard />}

      {isError && (
        <EmptyState
          icon={Activity}
          title="Couldn't load your check-ins"
          message={error?.message || 'Try again in a moment.'}
          action={
            <button className="btn-primary" onClick={() => refetch()}>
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
                <div className="flex items-center justify-between mb-2">
                  <span className="section-title">
                    Question {doneThisSession + 1} of{' '}
                    {pending.length + doneThisSession}
                  </span>
                  <span className="flex gap-1">
                    {Array.from({ length: pending.length + doneThisSession }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 rounded-full transition-all ${
                          i < doneThisSession
                            ? 'w-4 bg-teal'
                            : i === doneThisSession
                              ? 'w-6 bg-teal/60'
                              : 'w-1.5 bg-black/10 dark:bg-white/15'
                        }`}
                      />
                    ))}
                  </span>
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
            className="fixed inset-x-4 bottom-28 md:bottom-10 md:left-auto md:right-10 md:w-96 z-40"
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
          <h2 className="section-title mb-3">Answered today</h2>
          <ul className="space-y-2">
            {done.map((d) => (
              <li key={d.id} className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="w-4 h-4 text-great shrink-0" />
                <span className="text-navy/70 dark:text-slate-300 flex-1 truncate">
                  {d.prompt}
                </span>
                <span className="text-xs font-bold text-navy/60 dark:text-slate-300 whitespace-nowrap">
                  {renderAnswer(d)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 14-day trends */}
      <TrendsPanel />
    </Page>
  )
}

function renderAnswer(d) {
  if (d.status === 'skipped') return 'Skipped'
  if (d.answer == null) return '—'
  const unit = d.meta?.unit ? ` ${d.meta.unit}` : ''
  if (d.kind === 'scale' && d.meta?.labels) {
    const lbl = d.meta.labels[Number(d.answer) - (d.meta.min ?? 1)]
    if (lbl) return `${lbl.emoji || ''} ${lbl.label || lbl}`.trim()
  }
  if (d.kind === 'choice' && d.meta?.options) {
    const i = d.meta.options.indexOf(d.answer)
    if (i >= 0 && d.meta.titles?.[i]) return d.meta.titles[i]
  }
  return `${humanize(d.answer)}${unit}`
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

const TREND_META = [
  { key: 'sleep_hours', label: 'Sleep', unit: 'h', icon: Moon, color: '#6B7CFF' },
  { key: 'energy', label: 'Energy', unit: '/5', icon: Zap, color: '#F5A524' },
  { key: 'water_glasses', label: 'Water', unit: ' glasses', icon: Droplets, color: '#13A89E' },
  { key: 'activity_minutes', label: 'Activity', unit: ' min', icon: Footprints, color: '#12A150' },
]

function TrendsPanel() {
  const { data, isLoading } = useCheckinLog(14)
  // Server returns one row per day: { date, sleep_hours, energy, water_glasses, ... }
  const rows = useMemo(
    () => (Array.isArray(data) ? [...data].sort((a, b) => (a.date < b.date ? -1 : 1)) : []),
    [data],
  )

  const cards = TREND_META.map((m) => ({
    ...m,
    series: rows
      .filter((r) => r[m.key] != null)
      .map((r) => ({ date: shortDate(r.date), value: num(r[m.key]) })),
  })).filter((c) => c.series.length > 0)

  return (
    <section className="space-y-3">
      <h2 className="section-title px-1">Last 14 days</h2>

      {isLoading && <SkeletonCard />}

      {!isLoading && cards.length === 0 && (
        <div className="card p-5 text-sm text-navy/55 dark:text-slate-400 flex items-center gap-3">
          <Activity className="w-5 h-5 text-teal shrink-0" />
          Answer sleep, energy and water check-ins — your trends will show up here.
        </div>
      )}

      {!isLoading && cards.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {cards.map((m) => {
            const Icon = m.icon
            return (
              <div key={m.key} className="card p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="w-4 h-4" style={{ color: m.color }} />
                  <span className="section-title">{m.label}</span>
                  <span className="ml-auto text-xs font-bold text-navy/60 dark:text-slate-300">
                    avg {avg(m.series.map((s) => s.value))}
                    {m.unit}
                  </span>
                </div>
                {m.series.length >= 2 ? (
                  <TrendChart data={m.series} color={m.color} height={130} />
                ) : (
                  <p className="text-xs text-navy/50 dark:text-slate-500 py-6 text-center">
                    One more day of data to draw a trend.
                  </p>
                )}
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
