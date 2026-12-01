import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, Plus, Minus, X, Loader2, Check, Leaf, Egg, Drumstick } from 'lucide-react'
import { useFoodCategories, useFoodSearch } from '../hooks/useFoods.js'
import { fmt } from '../lib/format.js'

const VEG_ICON = {
  veg: <Leaf className="w-3 h-3 text-great" aria-label="Veg" />,
  egg: <Egg className="w-3 h-3 text-okay" aria-label="Egg" />,
  nonveg: <Drumstick className="w-3 h-3 text-needs" aria-label="Non-veg" />,
}

function unitText(food, qty) {
  if (food.unit === '100g') return `${Math.round(qty * 100)} g`
  const u = food.unit_label
  return `${qty} ${qty > 1 && !['tbsp', 'tsp'].includes(u) ? `${u}s` : u}`
}

/**
 * Pick foods from the HealthVerse food database and adjust portions.
 * Calls onSubmit([{ food_id, quantity }]).
 */
export function FoodPicker({ onSubmit, submitting = false, children }) {
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [plate, setPlate] = useState([]) // [{ food, quantity }]
  const results = useFoodSearch(q, category)
  const cats = useFoodCategories()

  const add = (food) =>
    setPlate((p) => {
      const hit = p.find((x) => x.food.id === food.id)
      if (hit)
        return p.map((x) =>
          x.food.id === food.id ? { ...x, quantity: Math.min(20, x.quantity + 1) } : x,
        )
      return [...p, { food, quantity: 1 }]
    })
  const change = (id, delta) =>
    setPlate((p) =>
      p
        .map((x) =>
          x.food.id === id
            ? { ...x, quantity: Math.round((x.quantity + delta) * 2) / 2 }
            : x,
        )
        .filter((x) => x.quantity > 0),
    )
  const remove = (id) => setPlate((p) => p.filter((x) => x.food.id !== id))

  const totals = useMemo(() => {
    const t = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
    for (const { food, quantity } of plate)
      for (const k of Object.keys(t)) t[k] += (food.per_unit[k] || 0) * quantity
    return t
  }, [plate])

  const inPlate = new Set(plate.map((x) => x.food.id))

  return (
    <div className="space-y-3">
      <label className="input input-group">
        <Search className="w-4 h-4 text-navy/40 dark:text-slate-500 shrink-0" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search roti, dal, paneer, idli…"
          aria-label="Search foods"
        />
        {q && (
          <button onClick={() => setQ('')} aria-label="Clear search">
            <X className="w-4 h-4 text-navy/40" />
          </button>
        )}
      </label>

      <div className="-mx-4 px-4 flex gap-2 overflow-x-auto scrollbar-none pb-0.5">
        <button
          className="pill shrink-0"
          data-active={category === ''}
          onClick={() => setCategory('')}
        >
          All
        </button>
        {(cats.data || []).map((c) => (
          <button
            key={c.id}
            className="pill shrink-0"
            data-active={category === c.id}
            onClick={() => setCategory(category === c.id ? '' : c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-black/[.06] dark:border-white/[.08] max-h-72 overflow-y-auto divide-y divide-black/[.05] dark:divide-white/[.06]">
        {results.isLoading && (
          <div className="p-3 space-y-2">
            <div className="skeleton h-10" />
            <div className="skeleton h-10" />
            <div className="skeleton h-10" />
          </div>
        )}
        {!results.isLoading && (results.data || []).length === 0 && (
          <p className="p-4 text-sm text-navy/55 dark:text-slate-400 text-center">
            No match. Try another name — or use “Describe” and the AI will work it out.
          </p>
        )}
        {(results.data || []).map((f) => (
          <button
            key={f.id}
            onClick={() => add(f)}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-teal/[.05] transition"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                {VEG_ICON[f.veg]}
                <span className="font-semibold text-sm text-navy dark:text-white truncate">
                  {f.name}
                </span>
              </div>
              <div className="text-[11px] text-navy/50 dark:text-slate-400 mt-0.5">
                1 {f.unit_label} · {fmt(f.per_unit.calories)} kcal ·{' '}
                {fmt(f.per_unit.protein_g, 1)} g protein
              </div>
            </div>
            <span
              className={`w-8 h-8 rounded-full grid place-items-center shrink-0 transition ${
                inPlate.has(f.id)
                  ? 'bg-teal text-white'
                  : 'bg-teal/10 text-teal'
              }`}
            >
              {inPlate.has(f.id) ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            </span>
          </button>
        ))}
      </div>

      <AnimatePresence initial={false}>
        {plate.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl bg-teal/[.05] dark:bg-teal/[.08] border border-teal/15 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="section-title !text-teal-700 dark:!text-teal-300">
                  Your plate
                </span>
                <span className="text-xs font-bold text-navy/60 dark:text-slate-300 tabular-nums">
                  {fmt(totals.calories)} kcal · P {fmt(totals.protein_g)}g · C{' '}
                  {fmt(totals.carbs_g)}g · F {fmt(totals.fat_g)}g
                </span>
              </div>
              {plate.map(({ food, quantity }) => (
                <div key={food.id} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-navy dark:text-white truncate">
                      {food.name}
                    </div>
                    <div className="text-[11px] text-navy/50 dark:text-slate-400">
                      {unitText(food, quantity)} ·{' '}
                      {fmt(food.per_unit.calories * quantity)} kcal
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      className="btn-outline btn-icon !w-8 !h-8"
                      onClick={() => change(food.id, -0.5)}
                      aria-label={`Less ${food.name}`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm font-extrabold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      className="btn-outline btn-icon !w-8 !h-8"
                      onClick={() => change(food.id, 0.5)}
                      aria-label={`More ${food.name}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      className="btn-ghost btn-icon !w-8 !h-8 text-navy/40"
                      onClick={() => remove(food.id)}
                      aria-label={`Remove ${food.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {children}

      <button
        className="btn-primary w-full"
        disabled={!plate.length || submitting}
        onClick={() =>
          onSubmit(plate.map(({ food, quantity }) => ({ food_id: food.id, quantity })))
        }
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
        {submitting
          ? 'Logging…'
          : plate.length
            ? `Log ${fmt(totals.calories)} kcal`
            : 'Add foods to your plate'}
      </button>
    </div>
  )
}
