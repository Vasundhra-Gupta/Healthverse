import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Sparkles,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
  ChevronDown,
  Utensils,
  Moon,
  Droplets,
  Zap,
  Flame,
  Info,
  FilePlus2,
  ArrowLeft,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  ReferenceLine,
} from 'recharts'
import { useImpact } from '../hooks/useImpact.js'
import { Markdown } from '../components/Markdown.jsx'
import { SpeakButton } from '../components/ui/VoiceButton.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
// import { scoreColor } from '../lib/colors.js'
import { shortDate } from '../lib/format.js'
import { Page } from '../components/ui/Page.jsx'
import { PageHeader } from '../components/ui/PageHeader.jsx'

const VERDICT = {
  improved: {
    label: 'Improved',
    icon: TrendingUp,
    bg: 'bg-great/10',
    text: 'text-great',
  },
  worsened: {
    label: 'Worsened',
    icon: TrendingDown,
    bg: 'bg-needs/10',
    text: 'text-needs',
  },
  stable: { label: 'Stable', icon: Minus, bg: 'bg-okay/10', text: 'text-okay' },
  in_range: {
    label: 'In range',
    icon: TrendingUp,
    bg: 'bg-great/10',
    text: 'text-great',
  },
}

export default function Impact() {
  const { data, isLoading, isError, error, refetch } = useImpact()

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4">
        <div className="skeleton h-8 w-48" />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="max-w-3xl mx-auto p-4 md:p-6">
        <EmptyState
          icon={AlertCircle}
          title="Couldn't load your impact story"
          message={error?.message || 'Try again in a moment.'}
          action={
            <button className="btn-primary" onClick={() => refetch()}>
              Try again
            </button>
          }
        />
      </div>
    )
  }

  if (data?.needs_more_reports) {
    return (
      <Page>
        <Header />
        <EmptyState
          icon={FilePlus2}
          title="Upload a second report to see impact"
          message="We need at least two reports with the same metric to show how your habits moved your numbers."
          action={
            <Link to="/reports" className="btn-primary">
              Go to Reports
            </Link>
          }
        />
      </Page>
    )
  }

  const metrics = data?.metrics || []
  const narrative = data?.narrative || ''
  const caveat = data?.caveat || ''

  return (
    <Page>
      <Header />

      {narrative && (
        <section className="card p-5 relative">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal" />
              <h2 className="font-bold text-navy dark:text-white">
                Your progress story
              </h2>
            </div>
            <SpeakButton text={narrative} />
          </div>
          <div className="mt-2">
            <Markdown>{narrative}</Markdown>
          </div>
        </section>
      )}

      {metrics.map((m) => (
        <MetricCard key={m.name} metric={m} />
      ))}

      {caveat && (
        <p className="text-[11px] text-navy/50 dark:text-slate-500 px-1 flex items-start gap-1.5">
          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{caveat}</span>
        </p>
      )}
    </Page>
  )
}

function Header() {
  return (
    <PageHeader
      title="Impact"
      subtitle="How your habits connect to your lab numbers."
      action={
        <Link to="/reports" className="btn-soft btn-sm">
          <FilePlus2 className="w-4 h-4" /> Reports
        </Link>
      }
    />
  )
}

/* ─────────────── Metric card ─────────────── */

function MetricCard({ metric }) {
  const v = VERDICT[metric.overall_verdict] || VERDICT.stable
  const VIcon = v.icon
  const [openInterval, setOpenInterval] = useState(0)

  // Build chart data: points + projected endpoint
  const chartData = useMemo(() => {
    const pts = (metric.points || []).map((p) => ({
      date: p.date,
      value: p.value,
    }))
    const proj = metric.projection
    if (
      proj &&
      proj.projected_value != null &&
      proj.horizon_days != null &&
      pts.length
    ) {
      const lastDate = new Date(pts[pts.length - 1].date)
      const end = new Date(lastDate)
      end.setDate(end.getDate() + proj.horizon_days)
      pts.push({
        date: end.toISOString().slice(0, 10),
        value: proj.projected_value,
        projected: true,
      })
    }
    return pts
  }, [metric])

  const hasLow = metric.low != null
  const hasHigh = metric.high != null
  const bandLow = hasLow ? Number(metric.low) : null
  const bandHigh = hasHigh ? Number(metric.high) : null
  const values = chartData.map((p) => p.value)
  const yMin = Math.floor(Math.min(...values, ...(hasLow ? [bandLow] : [])) * 0.9)
  const yMax = Math.ceil(Math.max(...values, ...(hasHigh ? [bandHigh] : [])) * 1.08)

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-5 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-extrabold text-navy dark:text-white capitalize">{metric.name}</h3>
          {(hasLow || hasHigh) && (
            <div className="text-xs text-navy/55 dark:text-slate-400 mt-0.5">
              Usual range: {hasLow ? metric.low : '—'}–{hasHigh ? metric.high : '—'}{' '}
              {metric.unit}
            </div>
          )}
        </div>
        <span className={`chip ${v.bg} ${v.text} shrink-0`}>
          <VIcon className="w-3 h-3" /> {v.label}
        </span>
      </div>

      <div className="h-48 -mx-1">
        <ResponsiveContainer>
          <LineChart
            data={chartData}
            margin={{ top: 8, right: 12, bottom: 0, left: -12 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,.05)" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10 }}
              tickFormatter={shortDate}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              domain={[yMin, yMax]}
              tick={{ fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={36}
            />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: 'none',
                boxShadow: '0 8px 24px -8px rgba(11,37,69,.2)',
                fontSize: 12,
              }}
            />
            {hasLow && hasHigh && (
              <ReferenceArea
                y1={bandLow}
                y2={bandHigh}
                fill="#12A150"
                fillOpacity={0.08}
              />
            )}
            {hasHigh && (
              <ReferenceLine
                y={bandHigh}
                stroke="#12A150"
                strokeDasharray="3 3"
                strokeOpacity={0.4}
              />
            )}
            <Line
              type="monotone"
              dataKey="value"
              stroke="var(--color-teal)"
              strokeWidth={2.5}
              dot={(props) => {
                const { cx, cy, payload, index } = props
                if (payload.projected) {
                  return (
                    <circle
                      key={index}
                      cx={cx}
                      cy={cy}
                      r={4}
                      fill="white"
                      stroke="var(--color-teal)"
                      strokeDasharray="2 2"
                      strokeWidth={2}
                    />
                  )
                }
                return (
                  <circle
                    key={index}
                    cx={cx}
                    cy={cy}
                    r={3.5}
                    fill="var(--color-teal)"
                  />
                )
              }}
              strokeDasharray="0"
              connectNulls={false}
            />
            {metric.projection?.projected_value != null && (
              <Line
                type="linear"
                dataKey={(d) => (d.projected ? d.value : null)}
                stroke="var(--color-teal)"
                strokeDasharray="4 4"
                strokeOpacity={0.55}
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {metric.projection?.projected_value != null && (
        <p className="text-xs text-navy/55 dark:text-slate-400 flex items-center gap-1.5">
          <span className="inline-block w-3 h-0.5 border-t-2 border-dashed border-teal" />
          Projection in {metric.projection.horizon_days} days:{' '}
          <strong className="text-navy dark:text-white">
            {Math.round(metric.projection.projected_value)} {metric.unit}
          </strong>
          {metric.projection.confidence && (
            <span className="text-[10px] opacity-70">
              · {metric.projection.confidence} confidence
            </span>
          )}
        </p>
      )}

      {/* Intervals */}
      {(metric.intervals || []).length > 0 && (
        <div className="pt-2 border-t border-black/[.05] dark:border-white/[.06]">
          <div className="text-xs font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400 mb-2">
            What changed between these reports
          </div>
          <div className="space-y-2">
            {metric.intervals.map((it, i) => {
              const iv = VERDICT[it.verdict] || VERDICT.stable
              const IIcon = iv.icon
              const isOpen = openInterval === i
              const quality = it.behavior?.quality
              return (
                <div
                  key={i}
                  className="rounded-xl bg-black/[.02] dark:bg-white/[.03]"
                >
                  <button
                    onClick={() => setOpenInterval(isOpen ? -1 : i)}
                    className="w-full flex items-center gap-3 p-3 text-left"
                  >
                    <div
                      className={`w-8 h-8 rounded-xl grid place-items-center ${iv.bg} ${iv.text}`}
                    >
                      <IIcon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-navy dark:text-white flex items-center gap-2 flex-wrap">
                        <span>{Math.round(it.start_value)}</span>
                        <ArrowRight className="w-3 h-3 text-navy/40" />
                        <span>
                          {Math.round(it.end_value)} {metric.unit}
                        </span>
                        <span
                          className={`chip text-[10px] ${iv.bg} ${iv.text}`}
                        >
                          {iv.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-navy/55 dark:text-slate-400">
                        {shortDate(it.from)} → {shortDate(it.to)} · {it.days}{' '}
                        days
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-navy/40 transition ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      className="overflow-hidden"
                    >
                      <div className="px-3 pb-3">
                        {quality === 'none' || quality === 'limited' ? (
                          <p className="text-xs text-navy/55 dark:text-slate-400 italic">
                            Log meals between reports to unlock insights.
                          </p>
                        ) : (
                          <HabitStatsRow b={it.behavior} />
                        )}
                      </div>
                    </motion.div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </motion.section>
  )
}

function HabitStatsRow({ b = {} }) {
  const stats = [
    {
      icon: Utensils,
      label: 'meals',
      value: b.meals_logged,
      color: 'text-teal',
    },
    {
      icon: Sparkles,
      label: 'avg score',
      value: b.avg_meal_score != null ? Math.round(b.avg_meal_score) : '—',
      color: 'text-great',
    },
    {
      icon: Flame,
      label: 'fried',
      value: b.pct_fried != null ? `${Math.round(b.pct_fried)}%` : '—',
      color: 'text-needs',
    },
    {
      icon: Zap,
      label: 'sugary',
      value:
        b.pct_sugary_drink != null ? `${Math.round(b.pct_sugary_drink)}%` : '—',
      color: 'text-needs',
    },
    {
      icon: Utensils,
      label: 'veg',
      value:
        b.pct_with_vegetables != null
          ? `${Math.round(b.pct_with_vegetables)}%`
          : '—',
      color: 'text-good',
    },
    {
      icon: Moon,
      label: 'sleep',
      value:
        b.avg_sleep_hours != null ? `${b.avg_sleep_hours.toFixed(1)}h` : '—',
      color: 'text-[#6B7CFF]',
    },
    {
      icon: Droplets,
      label: 'water',
      value:
        b.avg_water_glasses != null
          ? `${Math.round(b.avg_water_glasses)}`
          : '—',
      color: 'text-teal',
    },
    {
      icon: Zap,
      label: 'energy',
      value: b.avg_energy != null ? `${b.avg_energy.toFixed(1)}/5` : '—',
      color: 'text-okay',
    },
  ]
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {stats.map((s, i) => (
        <div key={i} className="rounded-xl bg-white dark:bg-white/[.04] p-2.5">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
            <s.icon className={`w-3 h-3 ${s.color}`} /> {s.label}
          </div>
          <div className="text-sm font-extrabold text-navy dark:text-white mt-0.5">
            {s.value ?? '—'}
          </div>
        </div>
      ))}
    </div>
  )
}
