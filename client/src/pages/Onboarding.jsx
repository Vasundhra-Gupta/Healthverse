import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
  Target,
  User2,
  Activity,
  Utensils,
  HeartPulse,
  Loader2,
  Flame,
} from 'lucide-react'
import { useUpdateProfile } from '../hooks/useAuth.js'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'

const GOALS = [
  { value: 'lose_weight', label: 'Lose weight', emoji: '⚖️' },
  { value: 'gain_muscle', label: 'Gain muscle', emoji: '💪' },
  { value: 'maintain', label: 'Maintain', emoji: '🧘' },
  { value: 'eat_healthier', label: 'Eat healthier', emoji: '🥗' },
  { value: 'manage_condition', label: 'Manage a condition', emoji: '🩺' },
]

const ACTIVITY = [
  { value: 'sedentary', label: 'Sedentary', hint: 'Desk job, little movement' },
  { value: 'light', label: 'Light', hint: 'Walks a few times a week' },
  { value: 'moderate', label: 'Moderate', hint: 'Exercise 3–4x per week' },
  { value: 'active', label: 'Active', hint: 'Daily training or manual work' },
]

const SEX = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
]

const TOTAL_STEPS = 4

export default function Onboarding() {
  const nav = useNavigate()
  const toast = useToast()
  const update = useUpdateProfile()

  const [step, setStep] = useState(0)
  const [plan, setPlan] = useState(null) // reveal result
  const [form, setForm] = useState({
    goal_type: '',
    age: '',
    sex: '',
    height_cm: '',
    weight_kg: '',
    activity_level: '',
    allergies: '',
    conditions: '',
    preferences: '',
    goals: '',
  })

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))
  const canNext = useMemo(() => {
    if (step === 0) return !!form.goal_type
    return true
  }, [step, form.goal_type])

  const submit = async () => {
    try {
      const payload = {
        goal_type: form.goal_type,
        age: form.age ? Number(form.age) : undefined,
        sex: form.sex || undefined,
        height_cm: form.height_cm ? Number(form.height_cm) : undefined,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : undefined,
        activity_level: form.activity_level || undefined,
        allergies: form.allergies || undefined,
        conditions: form.conditions || undefined,
        preferences: form.preferences || undefined,
        goals: form.goals || undefined,
      }
      const res = await update.mutateAsync(payload)
      // res may be profile or {profile, calorie_target, bmi, calorie_target_is_estimate}
      const profile = res?.profile || res
      setPlan({
        calorie_target: res?.calorie_target ?? profile?.calorie_target,
        calorie_target_is_estimate:
          res?.calorie_target_is_estimate ??
          profile?.calorie_target_is_estimate,
        bmi: res?.bmi ?? profile?.bmi,
      })
      localStorage.setItem('hv_onboarded', 'true')
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  const next = async () => {
    if (!canNext) return
    if (step < TOTAL_STEPS - 1) return setStep(step + 1)
    await submit()
  }

  if (plan)
    return (
      <PlanReveal
        plan={plan}
        form={form}
        onEnter={() => nav('/', { replace: true })}
      />
    )

  return (
    <div className="min-h-dvh bg-gradient-to-br from-mint to-teal-50 dark:from-[#071A2F] dark:to-[#0B1F38] flex flex-col">
      <header className="px-5 pt-6 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal to-teal-600 grid place-items-center text-white font-extrabold">
            H
          </div>
          <span className="font-extrabold text-navy dark:text-white">
            HealthVerse
          </span>
        </div>
        <button
          className="text-sm text-navy/60 dark:text-slate-400"
          onClick={() => {
            localStorage.setItem('hv_onboarded', 'true')
            nav('/')
          }}
        >
          Skip
        </button>
      </header>

      <ProgressDots step={step} total={TOTAL_STEPS} />

      <div className="flex-1 max-w-lg w-full mx-auto px-5 pb-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22 }}
            className="card p-6"
          >
            {step === 0 && (
              <StepGoal value={form.goal_type} onChange={set('goal_type')} />
            )}
            {step === 1 && <StepAbout form={form} set={set} />}
            {step === 2 && <StepActivity form={form} set={set} />}
            {step === 3 && <StepDetails form={form} set={set} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="px-5 pb-6 max-w-lg w-full mx-auto flex items-center justify-between gap-3">
        <button
          onClick={() => setStep(Math.max(0, step - 1))}
          disabled={step === 0}
          className="btn-ghost disabled:opacity-30"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <button
          onClick={next}
          disabled={!canNext || update.isPending}
          className="btn-primary"
        >
          {update.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : step === TOTAL_STEPS - 1 ? (
            <Sparkles className="w-4 h-4" />
          ) : (
            <ArrowRight className="w-4 h-4" />
          )}
          {step === TOTAL_STEPS - 1
            ? update.isPending
              ? 'Building your plan…'
              : 'See my plan'
            : 'Next'}
        </button>
      </footer>
    </div>
  )
}

/* ────────────── steps ────────────── */

function StepGoal({ value, onChange }) {
  return (
    <div className="space-y-4">
      <Header
        icon={<Target className="w-5 h-5" />}
        title="What matters most to you?"
        sub="Pick the goal you want us to shape your plan around. You can change it any time."
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {GOALS.map((g) => (
          <button
            key={g.value}
            onClick={() => onChange(g.value)}
            className={`text-left rounded-2xl px-4 py-3 border transition flex items-center gap-3
              ${
                value === g.value
                  ? 'bg-teal text-white border-teal shadow-soft scale-[1.01]'
                  : 'bg-white dark:bg-white/[.04] border-black/[.06] dark:border-white/[.08] hover:border-teal/40'
              }`}
          >
            <span className="text-xl">{g.emoji}</span>
            <span className="font-semibold text-sm flex-1">{g.label}</span>
            {value === g.value && <Check className="w-4 h-4" />}
          </button>
        ))}
      </div>
    </div>
  )
}

function StepAbout({ form, set }) {
  return (
    <div className="space-y-4">
      <Header
        icon={<User2 className="w-5 h-5" />}
        title="A little about you"
        sub="Helps us estimate your calorie needs. All optional."
      />
      <div className="grid grid-cols-2 gap-3">
        <NumField
          label="Age"
          value={form.age}
          onChange={set('age')}
          min={12}
          max={100}
          unit="yrs"
        />
        <NumField
          label="Height"
          value={form.height_cm}
          onChange={set('height_cm')}
          min={100}
          max={230}
          unit="cm"
        />
        <NumField
          label="Weight"
          value={form.weight_kg}
          onChange={set('weight_kg')}
          min={30}
          max={250}
          unit="kg"
        />
        <SelectField
          label="Sex"
          value={form.sex}
          onChange={set('sex')}
          options={SEX}
        />
      </div>
    </div>
  )
}

function StepActivity({ form, set }) {
  return (
    <div className="space-y-4">
      <Header
        icon={<Activity className="w-5 h-5" />}
        title="How active are you?"
        sub="Choose the closest fit — you can refine later."
      />
      <div className="space-y-2">
        {ACTIVITY.map((a) => (
          <button
            key={a.value}
            onClick={() => set('activity_level')(a.value)}
            className={`w-full text-left rounded-2xl px-4 py-3 border flex items-center gap-3 transition
              ${
                form.activity_level === a.value
                  ? 'bg-teal text-white border-teal shadow-soft'
                  : 'bg-white dark:bg-white/[.04] border-black/[.06] dark:border-white/[.08] hover:border-teal/40'
              }`}
          >
            <div
              className={`w-9 h-9 rounded-xl grid place-items-center ${form.activity_level === a.value ? 'bg-white/15' : 'bg-teal-50 dark:bg-teal/10'}`}
            >
              <Flame
                className={
                  form.activity_level === a.value
                    ? 'w-4 h-4 text-white'
                    : 'w-4 h-4 text-teal'
                }
              />
            </div>
            <div className="flex-1">
              <div className="font-semibold text-sm">{a.label}</div>
              <div
                className={`text-xs ${form.activity_level === a.value ? 'text-white/80' : 'text-navy/55 dark:text-slate-400'}`}
              >
                {a.hint}
              </div>
            </div>
            {form.activity_level === a.value && <Check className="w-4 h-4" />}
          </button>
        ))}
      </div>
    </div>
  )
}

function StepDetails({ form, set }) {
  return (
    <div className="space-y-4">
      <Header
        icon={<Utensils className="w-5 h-5" />}
        title="Anything we should know?"
        sub="Allergies, conditions, foods you love or avoid. Free text, comma-separated."
      />
      <TextField
        label="Allergies"
        placeholder="peanuts, shellfish"
        value={form.allergies}
        onChange={set('allergies')}
      />
      <TextField
        label="Conditions"
        placeholder="high LDL, thyroid"
        value={form.conditions}
        onChange={set('conditions')}
      />
      <TextField
        label="Diet preferences"
        placeholder="vegetarian, low-carb"
        value={form.preferences}
        onChange={set('preferences')}
      />
      <TextField
        label="Anything else?"
        placeholder="I want to build stamina for a marathon"
        value={form.goals}
        onChange={set('goals')}
      />
    </div>
  )
}

/* ────────────── shared bits ────────────── */

function Header({ icon, title, sub }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal/10 text-teal grid place-items-center shrink-0">
        {icon}
      </div>
      <div>
        <h2 className="text-lg font-extrabold leading-tight">{title}</h2>
        <p className="text-sm text-navy/60 dark:text-slate-400 mt-0.5">{sub}</p>
      </div>
    </div>
  )
}

function NumField({ label, value, onChange, min, max, unit }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
        {label}
      </span>
      <div className="mt-1 flex items-center gap-1 rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] px-3 min-h-[44px] focus-within:ring-2 focus-within:ring-teal/40">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-transparent outline-none text-sm py-2 w-full"
        />
        <span className="text-xs text-navy/50">{unit}</span>
      </div>
    </label>
  )
}

function SelectField({ label, value, onChange, options }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] px-3 min-h-[44px] text-sm outline-none focus:ring-2 focus:ring-teal/40"
      >
        <option value="">—</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function TextField({ label, placeholder, value, onChange }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] px-3 min-h-[44px] text-sm outline-none focus:ring-2 focus:ring-teal/40"
      />
    </label>
  )
}

function ProgressDots({ step, total }) {
  return (
    <div className="flex justify-center gap-2 py-4">
      {Array.from({ length: total }).map((_, i) => (
        <motion.div
          key={i}
          animate={{
            width: i === step ? 24 : 8,
            backgroundColor: i <= step ? '#13A89E' : 'rgba(0,0,0,.12)',
          }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="h-2 rounded-full"
        />
      ))}
    </div>
  )
}

/* ────────────── plan reveal ────────────── */

function PlanReveal({ plan, form, onEnter }) {
  const { calorie_target, bmi, calorie_target_is_estimate } = plan
  return (
    <div className="min-h-dvh bg-gradient-to-br from-teal to-teal-700 flex items-center justify-center p-6 text-white">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="max-w-md w-full text-center space-y-5"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.1, type: 'spring', stiffness: 260 }}
          className="w-16 h-16 rounded-3xl bg-white/20 mx-auto grid place-items-center"
        >
          <Sparkles className="w-8 h-8" />
        </motion.div>
        <div>
          <h1 className="text-3xl font-extrabold">Your daily plan</h1>
          <p className="text-white/80 text-sm mt-1">
            A calm starting point — we'll refine as you log meals.
          </p>
        </div>

        <div className="bg-white/15 rounded-2xl p-5 backdrop-blur grid grid-cols-2 gap-4">
          <Stat
            label="Calorie target"
            value={calorie_target ? `${Math.round(calorie_target)}` : '—'}
            suffix="kcal"
          />
          <Stat label="BMI" value={bmi ? Number(bmi).toFixed(1) : '—'} />
        </div>

        {calorie_target_is_estimate && (
          <p className="text-xs text-white/70">
            * Estimated from your profile — it gets more accurate as you log
            meals.
          </p>
        )}

        {form.goal_type && (
          <div className="inline-flex items-center gap-2 bg-white/15 rounded-full px-3 py-1.5 text-xs font-semibold">
            🎯 Focus: {form.goal_type.replace(/_/g, ' ')}
          </div>
        )}

        <button
          onClick={onEnter}
          className="btn bg-white text-teal-700 w-full font-bold"
        >
          Enter HealthVerse <ArrowRight className="w-4 h-4" />
        </button>
      </motion.div>
    </div>
  )
}

function Stat({ label, value, suffix }) {
  return (
    <div>
      <div className="text-xs text-white/70 uppercase tracking-wide">
        {label}
      </div>
      <div className="text-3xl font-extrabold leading-none mt-1">
        {value}
        <span className="text-sm font-semibold text-white/70 ml-1">
          {suffix}
        </span>
      </div>
    </div>
  )
}
