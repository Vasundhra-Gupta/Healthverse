// src/pages/MealDetail.jsx
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Trash2,
  Utensils,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  TrendingUp,
  RefreshCw,
  ChevronDown,
  Database,
  Camera,
  Keyboard,
} from 'lucide-react'
import { useMeal, useDeleteMeal } from '../hooks/useMeals.js'
import { ScoreRing } from '../components/ScoreRing.jsx'
import { NutrientBar } from '../components/NutrientBar.jsx'
import { ReasonList } from '../components/ReasonList.jsx'
import { Markdown } from '../components/Markdown.jsx'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { SpeakButton } from '../components/ui/VoiceButton.jsx'
import { ConfirmDialog } from '../components/ui/Modal.jsx'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { getMealImageObjectUrl, friendlyError } from '../api/client.js'
import { gradeColor } from '../lib/colors.js'
import { fmt, dayLabel, shortTime } from '../lib/format.js'

const SOURCE = {
  photo: { icon: Camera, label: 'From your photo' },
  text: { icon: Keyboard, label: 'From your description' },
  food_db: { icon: Database, label: 'From the food database' },
  demo: { icon: Sparkles, label: 'Demo data' },
}

export default function MealDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data: meal, isLoading, isError, error, refetch } = useMeal(id)
  const del = useDeleteMeal()
  const toast = useToast()

  const [img, setImg] = useState(null)
  const [confirmDel, setConfirmDel] = useState(false)

  useEffect(() => {
    if (!meal?.has_image) return
    let alive = true
    getMealImageObjectUrl(meal.id)
      .then((u) => alive && setImg(u))
      .catch(() => alive && setImg(null))
    return () => {
      alive = false
    }
  }, [meal?.id, meal?.has_image])

  const warnings = meal?.warnings || []
  const reasons = meal?.reasons || []
  const totals = meal?.totals || {}
  const coach = meal?.coach || {}
  const day = meal?.day || {}
  const lowConfidence =
    meal?.confidence === 'low' ||
    (typeof meal?.confidence === 'number' && meal.confidence < 0.55)
  const source = SOURCE[meal?.source]

  const handleDelete = async () => {
    try {
      await del.mutateAsync(id)
      toast.success('Meal deleted.')
      nav('/meals', { replace: true })
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-4">
        <div className="skeleton aspect-4/3 w-full rounded-2xl" />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  if (isError || !meal) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6">
        <EmptyState
          icon={Utensils}
          title="Couldn't open this meal"
          message={
            error?.message ||
            'It may have been deleted, or the connection dropped.'
          }
          action={
            <button className="btn-primary" onClick={() => refetch()}>
              Try again
            </button>
          }
        />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto pb-8 md:pt-2">
      {/* Hero */}
      <div className="relative md:px-6">
        <div className="relative aspect-[4/3] md:aspect-[16/9] bg-gradient-to-br from-teal-50 to-teal-100 dark:from-[#0F2A47] dark:to-[#0B1F38] overflow-hidden md:rounded-[1.25rem]">
          {img ? (
            <img
              src={img}
              alt={meal.name || 'Meal'}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full grid place-items-center text-teal/40">
              <Utensils className="w-12 h-12" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/20" />

          <button
            onClick={() => (window.history.length > 1 ? nav(-1) : nav('/meals'))}
            className="absolute top-3 left-3 w-10 h-10 rounded-full bg-black/50 text-white backdrop-blur grid place-items-center"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => setConfirmDel(true)}
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/50 text-white backdrop-blur grid place-items-center"
            aria-label="Delete meal"
          >
            <Trash2 className="w-5 h-5" />
          </button>

          {/* Score ring */}
          {meal.score != null && (
            <div className="absolute -bottom-10 right-5 md:right-11">
              <div className="rounded-full bg-white dark:bg-[#0F2A47] p-1.5 shadow-lift">
                <ScoreRing
                  score={meal.score}
                  size={92}
                  stroke={9}
                  label={meal.grade || ''}
                />
              </div>
            </div>
          )}

          <div className="absolute bottom-3 left-4 right-24 text-white">
            <div className="text-xs font-bold uppercase tracking-wider opacity-85">
              {meal.meal_type || 'meal'} · {dayLabel(meal.local_date)},{' '}
              {shortTime(meal.created_at)}
            </div>
            <h1 className="text-xl md:text-2xl font-extrabold leading-tight drop-shadow">
              {meal.name || 'Your meal'}
            </h1>
          </div>
        </div>
      </div>

      <div className="px-4 md:px-6 pt-12 space-y-4">
        <div className="flex flex-wrap items-center gap-2 pr-24">
          {meal.grade && (
            <span
              className="chip text-white"
              style={{ background: gradeColor(meal.grade) }}
            >
              {meal.grade}
            </span>
          )}
          {source && (
            <span className="chip bg-black/[.04] dark:bg-white/[.06] text-navy/60 dark:text-slate-300">
              <source.icon className="w-3 h-3" /> {source.label}
            </span>
          )}
        </div>

        {/* Confidence */}
        {lowConfidence && (
          <div className="rounded-2xl bg-okay/10 text-[#9a5b00] dark:text-okay border border-okay/25 p-3 text-sm">
            ⚠️ I'm not fully sure about the portions. If it looks off,{' '}
            <Link to="/meals/new?mode=foods" className="font-bold underline">
              pick the foods yourself
            </Link>
            .
          </div>
        )}
        {meal.notes && !lowConfidence && (
          <p className="text-xs text-navy/55 dark:text-slate-400">{meal.notes}</p>
        )}

        {/* Warnings banner */}
        {warnings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            role="alert"
            className="rounded-2xl border-2 border-okay/40 bg-okay/[.07] p-3 flex items-start gap-2"
          >
            <AlertTriangle className="w-5 h-5 text-okay shrink-0 mt-0.5" />
            <div className="text-sm text-navy dark:text-slate-200">
              <div className="font-bold text-okay">Heads up</div>
              <ul className="list-disc pl-4 mt-1 space-y-0.5">
                {warnings.map((w, i) => (
                  <li key={i}>
                    {typeof w === 'string'
                      ? w
                      : w.message || w.label || String(w)}
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}

        {/* Coach headline + summary */}
        {(coach.headline || coach.summary) && (
          <section className="card p-5">
            {coach.headline && (
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-extrabold text-navy dark:text-white leading-snug">
                  {coach.headline}
                </h2>
                {coach.summary && (
                  <SpeakButton text={`${coach.headline}. ${coach.summary}`} />
                )}
              </div>
            )}
            {coach.summary && (
              <div className="mt-2">
                <Markdown>{coach.summary}</Markdown>
              </div>
            )}
          </section>
        )}

        {/* Why this score? */}
        {reasons.length > 0 && (
          <section className="card p-5">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-teal" />
              <h2 className="font-bold text-navy dark:text-white">
                Why this score?
              </h2>
            </div>
            <ReasonList reasons={reasons} />
          </section>
        )}

        {/* Nutrition */}
        <section className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-navy dark:text-white">Nutrition</h2>
            {totals.calories != null && (
              <span className="text-xs font-semibold text-navy/60 dark:text-slate-400">
                {fmt(totals.calories)} kcal
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <NutrientBar
              label="Protein"
              value={totals.protein_g}
              max={40}
              color="#12A150"
            />
            <NutrientBar
              label="Carbs"
              value={totals.carbs_g}
              max={80}
              color="#13A89E"
            />
            <NutrientBar
              label="Fat"
              value={totals.fat_g}
              max={30}
              color="#F5A524"
            />
            <NutrientBar
              label="Sat fat"
              value={totals.sat_fat_g}
              max={15}
              color="#EF6A4C"
            />
            <NutrientBar
              label="Fibre"
              value={totals.fiber_g}
              max={15}
              color="#7BC043"
            />
            <NutrientBar
              label="Sugar"
              value={totals.sugar_g}
              max={30}
              color="#EF6A4C"
            />
            <NutrientBar
              label="Sodium"
              value={totals.sodium_mg}
              max={1500}
              unit="mg"
              color="#D92D20"
            />
          </div>

          {/* Items */}
          {meal.items?.length > 0 && (
            <details className="mt-2 group">
              <summary className="flex items-center justify-between cursor-pointer text-sm font-semibold text-teal list-none">
                <span>Item breakdown ({meal.items.length})</span>
                <ChevronDown className="w-4 h-4 transition group-open:rotate-180" />
              </summary>
              <ul className="mt-2 divide-y divide-black/[.06] dark:divide-white/[.06]">
                {meal.items.map((it, i) => (
                  <li
                    key={i}
                    className="py-2 flex items-center justify-between text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-navy dark:text-white truncate">
                        {it.name}
                      </div>
                      <div className="text-xs text-navy/55 dark:text-slate-400">
                        {it.portion}
                      </div>
                    </div>
                    <div className="text-xs text-navy/70 dark:text-slate-300 whitespace-nowrap">
                      {it.calories != null
                        ? `${Math.round(it.calories)} kcal`
                        : ''}
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="pt-2 border-t border-black/[.06] dark:border-white/[.06]">
            <div className="text-xs text-navy/55 dark:text-slate-400">
              Not quite right? Delete it and{' '}
              <Link to="/meals/new?mode=foods" className="text-teal font-bold">
                pick the exact foods
              </Link>
              .
            </div>
          </div>
        </section>

        {/* Swaps */}
        {coach.swaps?.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
              Try this next time
            </h2>
            {coach.swaps.map((s, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05 } }}
                className="card p-4 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal/10 grid place-items-center text-teal shrink-0">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <div className="text-sm text-navy dark:text-slate-200">
                  {typeof s === 'string'
                    ? s
                    : s.text || s.label || s.description || String(s)}
                </div>
              </motion.div>
            ))}
          </section>
        )}

        {/* Tip */}
        {coach.tip && (
          <section className="rounded-2xl bg-teal/[.06] border border-teal/20 p-4">
            <div className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-teal mt-0.5 shrink-0" />
              <p className="text-sm text-navy dark:text-slate-200">
                {coach.tip}
              </p>
            </div>
          </section>
        )}

        {/* Day impact */}
        {day.calorie_target != null && (
          <section className="card p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-navy dark:text-white">
                Day so far
              </span>
              <span className="text-teal font-semibold">
                {fmt(day.remaining ?? 0)} kcal left
              </span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-black/[.06] dark:bg-white/[.08] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{
                  width: `${Math.min(100, ((day.calories || 0) / (day.calorie_target || 1)) * 100)}%`,
                }}
                transition={{ duration: 0.9 }}
                className="h-full bg-teal"
              />
            </div>
            <div className="mt-1 text-xs text-navy/55 dark:text-slate-400">
              {fmt(day.calories ?? 0)} of {fmt(day.calorie_target)} kcal
            </div>
          </section>
        )}

        <div className="flex gap-2">
          <Link to="/meals/new" className="btn-soft flex-1">
            <Sparkles className="w-4 h-4" /> Log another
          </Link>
          <Link to="/meals" className="btn-ghost flex-1">
            <ArrowRight className="w-4 h-4" /> All meals
          </Link>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        onConfirm={handleDelete}
        busy={del.isPending}
        danger
        icon={Trash2}
        title="Delete this meal?"
        message="It will be removed from your history and the day's totals."
        confirmLabel="Delete"
      />
    </div>
  )
}
