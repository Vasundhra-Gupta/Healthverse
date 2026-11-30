import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  Award,
  TrendingUp,
  Info,
} from 'lucide-react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import {
  useProgressSummary,
  useProgressHistory,
  useProgressCalendar,
} from '../hooks/useProgress.js'
import { ScoreRing } from '../components/ScoreRing.jsx'
import { Heatmap } from '../components/Heatmap.jsx'
import { BadgeGrid } from '../components/BadgeGrid.jsx'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { fmt } from '../lib/format.js'

const COMPONENT_META = [
  { key: 'nutrition', label: 'Nutrition', color: '#12A150' },
  { key: 'consistency', label: 'Consistency', color: '#13A89E' },
  { key: 'wellbeing', label: 'Wellbeing', color: '#F5A524' },
  { key: 'engagement', label: 'Engagement', color: '#7BC043' },
]

export default function Progress() {
  const summary = useProgressSummary()
  const history = useProgressHistory(8)
  const calendar = useProgressCalendar(60)

  if (summary.isLoading) {
    return (
      <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4">
        <div className="skeleton h-8 w-48" />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  if (summary.isError) {
    return (
      <div className="max-w-3xl mx-auto p-4 md:p-6">
        <EmptyState
          icon={Info}
          title="Couldn't load progress"
          message={summary.error?.message || 'Try again in a moment.'}
          action={
            <button className="btn-primary" onClick={summary.refetch}>
              Try again
            </button>
          }
        />
      </div>
    )
  }

  const s = summary.data || {}
  const week = s.week || {}
  const components = week.components || {}
  const delta = s.delta
  const streak = s.streak || {}
  const badges = s.badges || []

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4 pb-24 md:pb-8">
      <header className="flex items-center gap-3">
        <Link to="/" className="btn-ghost !px-2 md:hidden" aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white">
            Progress
          </h1>
          <p className="text-sm text-navy/55 dark:text-slate-400 mt-0.5">
            Your week in nutrition, consistency, wellbeing and engagement.
          </p>
        </div>
      </header>

      {/* Hero: big ring + delta + streak */}
      <section className="card p-5 flex flex-col sm:flex-row items-center gap-6">
        <div className="shrink-0">
          {week.score != null ? (
            <ScoreRing
              score={week.score}
              size={160}
              stroke={14}
              label={week.label || ''}
            />
          ) : (
            <div className="w-40 h-40 rounded-full border-4 border-dashed border-black/[.08] dark:border-white/[.08] grid place-items-center text-center px-4 text-sm text-navy/50 dark:text-slate-400">
              Log meals this week to see your score
            </div>
          )}
        </div>
        <div className="flex-1 space-y-3 w-full">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
              This week
            </span>
            {delta != null && delta !== 0 && (
              <span
                className={`chip ${delta > 0 ? 'bg-great/10 text-great' : 'bg-needs/10 text-needs'}`}
              >
                {delta > 0 ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                )}
                {delta > 0 ? '+' : ''}
                {delta}
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Tile
              label="Streak"
              value={`${streak.current ?? 0} d`}
              tone="okay"
            />
            <Tile label="Best" value={`${streak.longest ?? 0} d`} />
            <Tile
              label="Badges"
              value={fmt(s.badges_earned ?? 0)}
              tone="great"
            />
          </div>
          {streak.at_risk && (
            <p className="text-xs font-semibold text-needs">
              ⚠️ Streak at risk — log something today.
            </p>
          )}
        </div>
      </section>

      {/* Components breakdown */}
      {Object.keys(components).length > 0 && (
        <section className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-navy dark:text-white">
              Why this score
            </h2>
            {week.confidence && (
              <span className="text-[11px] text-navy/50 dark:text-slate-400">
                Confidence: {week.confidence}
              </span>
            )}
          </div>
          <div className="space-y-3">
            {COMPONENT_META.map(({ key, label, color }) => {
              const c = components[key]
              if (!c) return null
              const available = c.available !== false
              return (
                <div key={key} className={available ? '' : 'opacity-50'}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-semibold text-navy dark:text-white">
                      {label}
                      {!available && (
                        <span className="text-xs font-normal text-navy/50 dark:text-slate-500 ml-1">
                          · log sleep to include
                        </span>
                      )}
                    </span>
                    <span
                      className="text-xs font-bold"
                      style={{ color: available ? color : '#94A3B8' }}
                    >
                      {available ? Math.round(c.value) : '—'}
                      <span className="text-[10px] text-navy/50 dark:text-slate-400 ml-1">
                        /100
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/[.06] dark:bg-white/[.08] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${available ? Math.min(100, c.value) : 0}%`,
                      }}
                      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full"
                      style={{ background: available ? color : '#94A3B8' }}
                    />
                  </div>
                  {c.detail && (
                    <p className="text-[11px] text-navy/55 dark:text-slate-400 mt-1">
                      {c.detail}
                    </p>
                  )}
                  {c.weight != null && (
                    <p className="text-[10px] text-navy/40 dark:text-slate-500 mt-0.5">
                      weight {Math.round(c.weight * 100)}% of score
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* History line */}
      <section className="card p-5">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-teal" />
          <h2 className="font-bold text-navy dark:text-white">Last 8 weeks</h2>
        </div>
        {history.isLoading ? (
          <div className="skeleton h-40 w-full" />
        ) : history.data?.length ? (
          <HistoryChart data={history.data} />
        ) : (
          <p className="text-sm text-navy/55 dark:text-slate-400">
            Not enough history yet — keep logging.
          </p>
        )}
      </section>

      {/* Heatmap */}
      <section className="card p-5">
        <h2 className="font-bold text-navy dark:text-white mb-3">
          Last 60 days
        </h2>
        {calendar.isLoading ? (
          <div className="skeleton h-16 w-full" />
        ) : (
          <Heatmap days={calendar.data || []} />
        )}
        <div className="mt-3 flex items-center gap-2 text-[11px] text-navy/55 dark:text-slate-400">
          <span>Less</span>
          {[20, 40, 60, 80, 95].map((s) => (
            <span
              key={s}
              className="w-3 h-3 rounded-[3px]"
              style={{ background: colorForScore(s) }}
            />
          ))}
          <span>More</span>
        </div>
      </section>

      {/* Badges */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <Award className="w-4 h-4 text-teal" />
          <h2 className="font-bold text-navy dark:text-white">Badges</h2>
        </div>
        {badges.length === 0 ? (
          <p className="text-sm text-navy/55 dark:text-slate-400">
            Badges unlock as you build your streak.
          </p>
        ) : (
          <BadgeGrid badges={badges} />
        )}
      </section>
    </div>
  )
}

function Tile({ label, value, tone }) {
  const color =
    tone === 'okay'
      ? 'text-okay'
      : tone === 'great'
        ? 'text-great'
        : 'text-navy dark:text-white'
  return (
    <div className="rounded-xl bg-black/[.03] dark:bg-white/[.04] p-2.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
        {label}
      </div>
      <div className={`text-lg font-extrabold mt-0.5 ${color}`}>{value}</div>
    </div>
  )
}

function HistoryChart({ data }) {
  const formatted = data.map((d) => ({ week: d.week_end, score: d.score }))
  const gradient = (
    <defs>
      <linearGradient id="scoreGrad" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor="#13A89E" stopOpacity={0.35} />
        <stop offset="100%" stopColor="#13A89E" stopOpacity={0} />
      </linearGradient>
    </defs>
  )
  return (
    <div className="h-48 -mx-1">
      <ResponsiveContainer>
        <LineChart
          data={formatted}
          margin={{ top: 8, right: 12, bottom: 0, left: -12 }}
        >
          {gradient}
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,.05)" />
          <XAxis
            dataKey="week"
            tick={{ fontSize: 10 }}
            tickFormatter={(v) => v?.slice(5)}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={32}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: 'none',
              boxShadow: '0 8px 24px -8px rgba(11,37,69,.2)',
              fontSize: 12,
            }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#13A89E"
            strokeWidth={2.5}
            dot={{ r: 3 }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function colorForScore(score) {
  if (score == null) return 'rgba(0,0,0,.06)'
  if (score >= 85) return '#12A150'
  if (score >= 70) return '#7BC043'
  if (score >= 55) return '#F5A524'
  return '#EF6A4C'
}
