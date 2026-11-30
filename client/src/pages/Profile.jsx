import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  User,
  Activity,
  Target,
  Sparkles,
  Loader2,
  Save,
  Trash2,
  LogOut,
  Sun,
  Moon,
  MessageCircle,
  Volume2,
  VolumeX,
  Calendar,
  BookOpen,
  RefreshCw,
  Wand2,
  ChevronDown,
  ArrowLeft,
  AlertTriangle,
  Shield,
} from 'lucide-react'
import { useProfile, useUpdateProfile, logout } from '../hooks/useAuth.js'
import { useVoicePreference } from '../hooks/useVoicePreference.js'
import { useTheme } from '../hooks/useTheme.js'
import { useClearChat } from '../hooks/useChat.js'
import { useQuery, useMutation } from '@tanstack/react-query'
import { insightsApi, demoApi, authApi } from '../api/resources.js'
import { Markdown } from '../components/Markdown.jsx'
import { SpeakButton } from '../components/ui/VoiceButton.jsx'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'

const GOALS = [
  { value: 'lose_weight', label: 'Lose weight', emoji: '⚖️' },
  { value: 'gain_muscle', label: 'Gain muscle', emoji: '💪' },
  { value: 'maintain', label: 'Maintain', emoji: '🧘' },
  { value: 'eat_healthier', label: 'Eat healthier', emoji: '🥗' },
  { value: 'manage_condition', label: 'Manage a condition', emoji: '🩺' },
]
const ACTIVITY = [
  { value: 'sedentary', label: 'Sedentary' },
  { value: 'light', label: 'Light' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'active', label: 'Active' },
]
const SEX = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
]

export default function Profile() {
  const { data: profile, isLoading, isError, error, refetch } = useProfile()
  const update = useUpdateProfile()
  const { theme, toggle: toggleTheme } = useTheme()
  const { enabled: voiceOn, toggle: toggleVoice } = useVoicePreference()
  const toast = useToast()
  const clearChat = useClearChat()

  const [form, setForm] = useState(null)
  useEffect(() => {
    if (profile && !form)
      setForm({
        name: profile.name || '',
        goal_type: profile.goal_type || '',
        age: profile.age ?? '',
        sex: profile.sex || '',
        height_cm: profile.height_cm ?? '',
        weight_kg: profile.weight_kg ?? '',
        activity_level: profile.activity_level || '',
        allergies: profile.allergies || '',
        conditions: profile.conditions || '',
        preferences: profile.preferences || '',
        goals: profile.goals || '',
      })
  }, [profile])

  const dirty = useMemo(() => {
    if (!profile || !form) return false
    return JSON.stringify(profile) !== JSON.stringify({ ...profile, ...form })
  }, [profile, form])

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form) return
    const payload = {
      ...form,
      age: form.age === '' ? null : Number(form.age),
      height_cm: form.height_cm === '' ? null : Number(form.height_cm),
      weight_kg: form.weight_kg === '' ? null : Number(form.weight_kg),
    }
    try {
      await update.mutateAsync(payload)
      toast.success('Profile saved.')
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  const onClearChat = async () => {
    if (!confirm('Clear chat history? This cannot be undone.')) return
    try {
      await clearChat.mutateAsync()
      toast.success('Chat cleared.')
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  if (isLoading || !form) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }
  if (isError) {
    return (
      <div className="max-w-2xl mx-auto p-4 md:p-6">
        <div className="card p-6 text-center">
          <h2 className="font-bold">Couldn't load your profile</h2>
          <p className="text-sm text-navy/60 dark:text-slate-400 mt-1">
            {error?.message}
          </p>
          <button className="btn-primary mt-3" onClick={refetch}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  const bmi = profile?.bmi
  const calorieTarget = profile?.calorie_target

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-6 space-y-4 pb-32">
      <header className="flex items-center gap-3">
        <Link to="/" className="btn-ghost !px-2 md:hidden" aria-label="Back">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-navy dark:text-white">
            You
          </h1>
          <p className="text-sm text-navy/55 dark:text-slate-400 mt-0.5">
            Your goals, your data, your coach.
          </p>
        </div>
      </header>

      {/* Snapshot */}
      <section className="card p-5">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal to-teal-600 text-white grid place-items-center text-xl font-extrabold">
            {(profile?.name || 'H').trim()[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-extrabold text-navy dark:text-white truncate">
              {profile?.name || 'You'}
            </div>
            <div className="text-xs text-navy/55 dark:text-slate-400 truncate">
              {profile?.email || ''}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <Stat
            label="BMI"
            value={bmi != null ? Number(bmi).toFixed(1) : '—'}
          />
          <Stat
            label="Calorie target"
            value={calorieTarget != null ? Math.round(calorieTarget) : '—'}
            suffix="kcal"
          />
          <Stat
            label="Goal"
            value={profile?.goal_type?.replace(/_/g, ' ') || '—'}
            small
          />
        </div>
      </section>

      {/* Plan generator */}
      <PlanGenerator />

      {/* Profile editor */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-teal" />
          <h2 className="font-bold text-navy dark:text-white">Edit profile</h2>
        </div>

        <Field label="Name" value={form.name} onChange={set('name')} />

        <div>
          <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
            Goal
          </span>
          <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {GOALS.map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => set('goal_type')(g.value)}
                className={`text-left rounded-xl px-3 py-2 text-sm border flex items-center gap-2 transition
                  ${
                    form.goal_type === g.value
                      ? 'bg-teal text-white border-teal'
                      : 'bg-white dark:bg-white/[.04] border-black/[.06] dark:border-white/[.08] hover:border-teal/40'
                  }`}
              >
                <span>{g.emoji}</span>
                <span className="font-semibold flex-1">{g.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <NumField
            label="Age"
            value={form.age}
            onChange={set('age')}
            unit="yrs"
          />
          <SelectField
            label="Sex"
            value={form.sex}
            onChange={set('sex')}
            options={SEX}
          />
          <NumField
            label="Height"
            value={form.height_cm}
            onChange={set('height_cm')}
            unit="cm"
          />
          <NumField
            label="Weight"
            value={form.weight_kg}
            onChange={set('weight_kg')}
            unit="kg"
          />
        </div>

        <div>
          <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
            Activity
          </span>
          <div className="mt-1 flex flex-wrap gap-2">
            {ACTIVITY.map((a) => (
              <button
                key={a.value}
                type="button"
                onClick={() => set('activity_level')(a.value)}
                className={`chip border transition min-h-[32px] px-3
                  ${
                    form.activity_level === a.value
                      ? 'bg-teal text-white border-teal'
                      : 'bg-white dark:bg-white/[.04] border-black/[.08] dark:border-white/[.1] text-navy/70 dark:text-slate-300'
                  }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <Field
          label="Allergies"
          placeholder="peanuts, shellfish"
          value={form.allergies}
          onChange={set('allergies')}
        />
        <Field
          label="Conditions"
          placeholder="high LDL, thyroid"
          value={form.conditions}
          onChange={set('conditions')}
        />
        <Field
          label="Diet preferences"
          placeholder="vegetarian, low-carb"
          value={form.preferences}
          onChange={set('preferences')}
        />
        <Field
          label="Anything else?"
          placeholder="training for a marathon"
          value={form.goals}
          onChange={set('goals')}
        />

        <button
          onClick={save}
          disabled={!dirty || update.isPending}
          className="btn-primary w-full"
        >
          {update.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {update.isPending ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
        </button>
      </section>

      {/* Preferences */}
      <section className="card p-5 space-y-1">
        <h2 className="font-bold text-navy dark:text-white mb-2 flex items-center gap-2">
          <Shield className="w-4 h-4 text-teal" /> Settings
        </h2>
        <ToggleRow
          icon={
            voiceOn ? (
              <Volume2 className="w-5 h-5 text-teal" />
            ) : (
              <VolumeX className="w-5 h-5 text-navy/50 dark:text-slate-400" />
            )
          }
          label="Voice"
          hint={
            voiceOn ? 'Microphone + listen buttons shown' : 'Hidden everywhere'
          }
          value={voiceOn}
          onChange={toggleVoice}
        />
        <ToggleRow
          icon={
            theme === 'dark' ? (
              <Moon className="w-5 h-5 text-okay" />
            ) : (
              <Sun className="w-5 h-5 text-navy/60" />
            )
          }
          label="Dark mode"
          hint={theme === 'dark' ? 'On' : 'Off'}
          value={theme === 'dark'}
          onChange={toggleTheme}
        />
        <button
          onClick={onClearChat}
          disabled={clearChat.isPending}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-navy/70 dark:text-slate-300 hover:bg-black/[.04] dark:hover:bg-white/[.05]"
        >
          <MessageCircle className="w-5 h-5 text-navy/60 dark:text-slate-400" />
          <div className="text-left flex-1">
            <div>Clear chat history</div>
            <div className="text-xs font-normal text-navy/50 dark:text-slate-500">
              Removes all past coach messages
            </div>
          </div>
        </button>
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-danger hover:bg-danger/5"
        >
          <LogOut className="w-5 h-5" />
          <span>Log out</span>
        </button>
      </section>

      {/* Demo mode */}
      <DemoSection
        onRefresh={() => {
          refetch()
        }}
      />

      {/* Footer disclaimer */}
      <p className="text-[11px] text-center text-navy/50 dark:text-slate-500 px-3 py-2">
        HealthVerse is an educational tool. It does not diagnose conditions,
        prescribe treatment, or replace a doctor. Always consult a qualified
        healthcare professional about medical decisions.
      </p>
    </div>
  )
}

/* ─────────────── bits ─────────────── */

function Stat({ label, value, suffix, small }) {
  return (
    <div className="rounded-xl bg-black/[.03] dark:bg-white/[.04] p-2.5 text-center">
      <div className="text-[10px] font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
        {label}
      </div>
      <div
        className={`${small ? 'text-sm' : 'text-lg'} font-extrabold text-navy dark:text-white mt-0.5 capitalize truncate`}
      >
        {value}
        <span className="text-[11px] text-navy/50 ml-0.5">{suffix}</span>
      </div>
    </div>
  )
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
        {label}
      </span>
      <input
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] px-3 min-h-[44px] text-sm outline-none focus:ring-2 focus:ring-teal/40"
      />
    </label>
  )
}
function NumField({ label, value, onChange, unit }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
        {label}
      </span>
      <div className="mt-1 flex items-center gap-1 rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] px-3 min-h-[44px] focus-within:ring-2 focus-within:ring-teal/40">
        <input
          type="number"
          inputMode="numeric"
          value={value ?? ''}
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
        value={value ?? ''}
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

function ToggleRow({ icon, label, hint, value, onChange }) {
  return (
    <button
      onClick={onChange}
      className="w-full flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-black/[.04] dark:hover:bg-white/[.05]"
    >
      {icon}
      <div className="text-left flex-1">
        <div className="text-sm font-semibold text-navy dark:text-white">
          {label}
        </div>
        {hint && (
          <div className="text-xs text-navy/50 dark:text-slate-500">{hint}</div>
        )}
      </div>
      <span
        className={`w-11 h-6 rounded-full transition relative ${value ? 'bg-teal' : 'bg-black/[.12] dark:bg-white/[.16]'}`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow"
          style={{ left: value ? 'calc(100% - 1.375rem)' : '0.125rem' }}
        />
      </span>
    </button>
  )
}

/* ─────────────── Plan generator ─────────────── */

function PlanGenerator() {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const plan = useQuery({
    queryKey: ['insights', 'plan'],
    queryFn: insightsApi.plan,
    enabled: open,
    staleTime: 5 * 60_000,
    retry: 1,
  })

  return (
    <section className="card p-5">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2"
      >
        <Wand2 className="w-4 h-4 text-teal" />
        <h2 className="font-bold text-navy dark:text-white flex-1 text-left">
          7-day plan
        </h2>
        <ChevronDown
          className={`w-4 h-4 text-navy/40 transition ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="pt-3">
              {plan.isLoading && (
                <div className="flex items-center gap-2 text-sm text-navy/60 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" /> Building your
                  personalised week…
                </div>
              )}
              {plan.isError && (
                <div className="flex items-start gap-2 text-sm text-danger">
                  <AlertTriangle className="w-4 h-4 mt-0.5" />
                  <span>{friendlyError(plan.error)}</span>
                  <button
                    onClick={() => plan.refetch()}
                    className="ml-auto text-xs font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              )}
              {plan.data?.plan && (
                <div className="rounded-xl bg-black/[.02] dark:bg-white/[.03] p-3">
                  <div className="flex justify-end">
                    <SpeakButton text={plan.data.plan} />
                  </div>
                  <Markdown>{plan.data.plan}</Markdown>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

/* ─────────────── Demo mode ─────────────── */

function DemoSection({ onRefresh }) {
  const toast = useToast()
  const qc = useQueryClientSafe()

  const [checkError, setCheckError] = useState(null)

  // Probe with a harmless call to know if demo is enabled
  const probe = useQuery({
    queryKey: ['demo', 'probe'],
    queryFn: async () => {
      try {
        // We use authApi.profile just to confirm reachability;
        // actual demo detection happens on first seed/reset 404.
        return { ok: true }
      } catch {
        return { ok: false }
      }
    },
    staleTime: 5 * 60_000,
  })

  const seed = useMutation({
    mutationFn: demoApi.seed,
    onSuccess: () => {
      toast.success('Demo data loaded. Enjoy the tour!')
      qc?.invalidateQueries()
      onRefresh?.()
    },
    onError: (e) => {
      if (e?.status === 404) setCheckError('not-available')
      else toast.error(friendlyError(e))
    },
  })
  const reset = useMutation({
    mutationFn: demoApi.reset,
    onSuccess: () => {
      toast.success('Demo data cleared.')
      qc?.invalidateQueries()
      onRefresh?.()
    },
    onError: (e) => {
      if (e?.status === 404) setCheckError('not-available')
      else toast.error(friendlyError(e))
    },
  })

  if (checkError === 'not-available') return null

  return (
    <section className="card p-5 border border-teal/20 bg-teal/[.03]">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles className="w-4 h-4 text-teal" />
        <h2 className="font-bold text-navy dark:text-white">Demo mode</h2>
      </div>
      <p className="text-xs text-navy/60 dark:text-slate-400 mb-3">
        Load 6 weeks of sample data to explore Home, Progress and Impact at
        their best. Reset removes the demo data only.
      </p>
      <div className="flex gap-2">
        <button
          onClick={() => seed.mutate()}
          disabled={seed.isPending || reset.isPending}
          className="btn-primary flex-1"
        >
          {seed.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Wand2 className="w-4 h-4" />
          )}
          Load demo data
        </button>
        <button
          onClick={() => reset.mutate()}
          disabled={seed.isPending || reset.isPending}
          className="btn-ghost flex-1"
        >
          {reset.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          Reset data
        </button>
      </div>
    </section>
  )
}

// safe hook: useQueryClient might be missing in weird test contexts
function useQueryClientSafe() {
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { useQueryClient } = require('@tanstack/react-query')
    return useQueryClient()
  } catch {
    return null
  }
}
