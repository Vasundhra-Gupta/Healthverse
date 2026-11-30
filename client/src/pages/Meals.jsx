import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Camera,
  Utensils,
  ChevronRight,
  Loader2,
  CalendarDays,
} from 'lucide-react'
import { useMealsInfinite } from '../hooks/useMeals.js'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
import { getMealImageObjectUrl } from '../api/client.js'
import { scoreColor } from '../lib/colors.js'
import { todayISO } from '../lib/format.js'
import { itemFadeUp, listStagger } from '../lib/motion.js'

const STRIP_DAYS = 14

function dateStrip() {
  const out = []
  const now = new Date()
  for (let i = 0; i < STRIP_DAYS; i++) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    out.push({
      iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      dow: d.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2),
      day: d.getDate(),
      isToday: i === 0,
    })
  }
  return out
}

export default function Meals() {
  const [activeDate, setActiveDate] = useState('')
  const strip = useMemo(dateStrip, [])
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useMealsInfinite(activeDate || undefined)

  const sentinelRef = useRef(null)
  useEffect(() => {
    const el = sentinelRef.current
    if (!el || !hasNextPage) return
    const io = new IntersectionObserver(
      (entries) =>
        entries[0].isIntersecting && !isFetchingNextPage && fetchNextPage(),
      { rootMargin: '300px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const items = useMemo(() => {
    const flat = (data?.pages || []).flatMap((p) => p?.items || p || [])
    return flat
  }, [data])

  // Group by date
  const groups = useMemo(() => {
    const map = new Map()
    for (const m of items) {
      const iso = (m.created_at || '').slice(0, 10)
      if (!map.has(iso)) map.set(iso, [])
      map.get(iso).push(m)
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [items])

  return (
    <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4 pb-24 md:pb-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white">
            Meals
          </h1>
          <p className="text-sm text-navy/55 dark:text-slate-400 mt-0.5">
            {items.length} meal{items.length === 1 ? '' : 's'} logged
          </p>
        </div>
        <Link to="/meals/new" className="btn-primary">
          <Camera className="w-4 h-4" /> Log a meal
        </Link>
      </header>

      {/* Date strip */}
      <div
        className="-mx-4 px-4 overflow-x-auto pb-1"
        style={{ scrollbarWidth: 'none' }}
      >
        <div className="flex gap-2">
          <button
            onClick={() => setActiveDate('')}
            className={`shrink-0 rounded-2xl min-w-[56px] px-3 py-2 text-center border transition
              ${
                activeDate === ''
                  ? 'bg-teal text-white border-teal shadow-soft'
                  : 'bg-white dark:bg-white/[.04] border-black/[.06] dark:border-white/[.08] text-navy/70 dark:text-slate-300'
              }`}
          >
            <CalendarDays className="w-4 h-4 mx-auto" />
            <span className="text-[10px] font-bold mt-1 block">All</span>
          </button>
          {strip.map((d) => (
            <button
              key={d.iso}
              onClick={() => setActiveDate(d.iso)}
              className={`shrink-0 rounded-2xl min-w-[56px] px-3 py-2 text-center border transition
                ${
                  activeDate === d.iso
                    ? 'bg-teal text-white border-teal shadow-soft'
                    : 'bg-white dark:bg-white/[.04] border-black/[.06] dark:border-white/[.08] text-navy/70 dark:text-slate-300'
                }`}
            >
              <span className="text-[10px] font-bold uppercase opacity-70">
                {d.dow}
              </span>
              <div className="text-lg font-extrabold leading-none mt-0.5">
                {d.day}
              </div>
              {d.isToday && <span className="text-[9px] font-bold">TODAY</span>}
            </button>
          ))}
        </div>
      </div>

      {isLoading && (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {isError && (
        <EmptyState
          icon={Utensils}
          title="Couldn't load your meals"
          message={error?.message || 'Check your connection and try again.'}
          action={
            <button className="btn-primary" onClick={refetch}>
              Try again
            </button>
          }
        />
      )}

      {!isLoading && !isError && items.length === 0 && (
        <EmptyState
          icon={Camera}
          title={activeDate ? 'No meals that day' : 'No meals yet'}
          message={
            activeDate
              ? 'Try a different day, or log one now.'
              : 'Snap your first meal and get an honest verdict in seconds.'
          }
          action={
            <Link to="/meals/new" className="btn-primary">
              <Camera className="w-4 h-4" /> Log a meal
            </Link>
          }
        />
      )}

      {/* Timeline groups */}
      <motion.div
        variants={listStagger}
        initial="initial"
        animate="enter"
        className="space-y-5"
      >
        {groups.map(([iso, meals]) => (
          <motion.section key={iso} variants={itemFadeUp}>
            <div className="flex items-center gap-2 mb-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
                {iso === todayISO()
                  ? 'Today'
                  : new Date(iso).toLocaleDateString('en-IN', {
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                    })}
              </h2>
              <span className="chip bg-black/[.04] dark:bg-white/[.06] text-navy/60 dark:text-slate-400">
                {meals.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {meals.map((m) => (
                <MealTile key={m.id} meal={m} />
              ))}
            </div>
          </motion.section>
        ))}
      </motion.div>

      <div ref={sentinelRef} />
      {isFetchingNextPage && (
        <div className="flex justify-center py-4 text-teal">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      )}
    </div>
  )
}

function MealTile({ meal }) {
  const [img, setImg] = useState(null)
  useEffect(() => {
    if (meal.has_image)
      getMealImageObjectUrl(meal.id)
        .then(setImg)
        .catch(() => {})
  }, [meal.id, meal.has_image])

  const color = scoreColor(meal.score)

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
    >
      <Link
        to={`/meals/${meal.id}`}
        className="block card overflow-hidden hover:shadow-lift transition"
      >
        <div className="relative aspect-square bg-black/[.04] dark:bg-white/[.05] overflow-hidden">
          {img ? (
            <img
              src={img}
              alt={meal.name || 'Meal'}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full grid place-items-center text-navy/20 dark:text-white/20">
              <Utensils className="w-8 h-8" />
            </div>
          )}
          {meal.score != null && (
            <div
              className="absolute top-2 right-2 rounded-full px-2 py-0.5 text-xs font-extrabold text-white shadow"
              style={{ background: color }}
            >
              {meal.score}
            </div>
          )}
          {meal.meal_type && (
            <div className="absolute bottom-2 left-2 chip bg-black/55 text-white text-[10px] capitalize backdrop-blur">
              {meal.meal_type}
            </div>
          )}
        </div>
        <div className="p-3">
          <div className="font-semibold text-sm text-navy dark:text-white truncate">
            {meal.name || 'Meal'}
          </div>
          <div className="text-xs text-navy/55 dark:text-slate-400 mt-0.5">
            {meal.created_at
              ? new Date(meal.created_at).toLocaleTimeString('en-IN', {
                  hour: 'numeric',
                  minute: '2-digit',
                })
              : ''}
            {meal.totals?.calories
              ? ` · ${Math.round(meal.totals.calories)} kcal`
              : ''}
          </div>
        </div>
      </Link>
    </motion.div>
  )
}
