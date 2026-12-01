import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  User,
  Loader2,
  Save,
  LogOut,
  Sun,
  Moon,
  MessageCircle,
  Volume2,
  VolumeX,
  RefreshCw,
  Wand2,
  ChevronDown,
  AlertTriangle,
  Shield,
  Bell,
  BellOff,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useProfile, useUpdateProfile, logout } from '../hooks/useAuth.js'
import { useVoicePreference } from '../hooks/useVoicePreference.js'
import { useTheme } from '../hooks/useTheme.js'
import { useClearChat } from '../hooks/useChat.js'
import {
  useReminderSettings,
  useSaveReminderSettings,
} from '../hooks/useNotifications.js'
import { insightsApi, demoApi, notificationsApi } from '../api/resources.js'
import { Markdown } from '../components/Markdown.jsx'
import { SpeakButton } from '../components/ui/VoiceButton.jsx'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'
import { SkeletonCard } from '../components/ui/Skeleton.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { ConfirmDialog } from '../components/ui/Modal.jsx'
import { Page } from '../components/ui/Page.jsx'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import InstallButton from '../components/InstallButton.jsx'
import {
  TextField,
  NumField,
  SelectField,
  Toggle,
  PillGroup,
} from '../components/ui/Field.jsx'
import {
  SLOT_META,
  notificationSupport,
  requestPermission,
  showLocalNotification,
  subscribePush,
  unsubscribePush,
} from '../lib/notifications.js'
import { goalLabel, initials, tzOffset } from '../lib/format.js'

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
const FIELDS = [
  'name',
  'goal_type',
  'age',
  'sex',
  'height_cm',
  'weight_kg',
  'activity_level',
  'allergies',
  'conditions',
  'preferences',
  'goals',
]

const toForm = (p) =>
  Object.fromEntries(FIELDS.map((k) => [k, p?.[k] == null ? '' : String(p[k])]))

export default function Profile() {
  const { data: profile, isLoading, isError, error, refetch } = useProfile()
  const update = useUpdateProfile()
  const { theme, toggle: toggleTheme } = useTheme()
  const { enabled: voiceOn, toggle: toggleVoice } = useVoicePreference()
  const toast = useToast()
  const clearChat = useClearChat()
  const location = useLocation()
  const [form, setForm] = useState(null)
  const [confirmChat, setConfirmChat] = useState(false)

  useEffect(() => {
    if (profile) setForm(toForm(profile))
  }, [profile])

  // Deep-link from the notification bell: /profile#reminders
  useEffect(() => {
    if (location.hash && form) {
      setTimeout(
        () =>
          document
            .querySelector(location.hash)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        150,
      )
    }
  }, [location.hash, form])

  const dirty = useMemo(() => {
    if (!profile || !form) return false
    const base = toForm(profile)
    return FIELDS.some((k) => base[k] !== form[k])
  }, [profile, form])

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  const save = async () => {
    if (!form) return
    const num = (v) => (v === '' ? null : Number(v))
    const payload = {
      ...form,
      age: num(form.age),
      height_cm: num(form.height_cm),
      weight_kg: num(form.weight_kg),
    }
    try {
      await update.mutateAsync(payload)
      toast.success('Profile saved.')
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  const onClearChat = async () => {
    try {
      await clearChat.mutateAsync()
      setConfirmChat(false)
      toast.success('Chat cleared.')
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  if (isError) {
    return (
      <Page>
        <EmptyState
          icon={User}
          title="Couldn't load your profile"
          message={error?.message || 'Check your connection and try again.'}
          action={
            <button className="btn-primary" onClick={() => refetch()}>
              Try again
            </button>
          }
        />
      </Page>
    )
  }
  if (isLoading || !form) {
    return (
      <Page>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader title="You" subtitle="Your goals, your data, your coach." />

      {/* Snapshot */}
      <section className="card overflow-hidden">
        <div className="hero-gradient p-5 flex items-center gap-4 text-white">
          <div className="w-16 h-16 rounded-2xl bg-white/20 grid place-items-center text-2xl font-extrabold backdrop-blur">
            {initials(profile?.name || profile?.email)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-extrabold text-lg truncate">
              {profile?.name || 'You'}
            </div>
            <div className="text-xs text-white/80 truncate">
              {profile?.email}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 p-4">
          <Stat
            label="BMI"
            value={profile?.bmi != null ? Number(profile.bmi).toFixed(1) : '—'}
            hint={profile?.bmi_category}
          />
          <Stat
            label="Daily target"
            value={
              profile?.calorie_target != null
                ? Math.round(profile.calorie_target)
                : '—'
            }
            suffix="kcal"
            hint={profile?.calorie_target_is_estimate ? 'estimate' : null}
          />
          <Stat label="Goal" value={goalLabel(profile?.goal_type)} small />
        </div>
      </section>

      <PlanGenerator />

      {/* Profile editor */}
      <section className="card p-5 space-y-4">
        <h2 className="font-extrabold text-navy dark:text-white flex items-center gap-2">
          <User className="w-4 h-4 text-teal" /> Edit profile
        </h2>

        <TextField label="Name" value={form.name} onChange={set('name')} />

        <div>
          <div className="label">Goal</div>
          <PillGroup options={GOALS} value={form.goal_type} onChange={set('goal_type')} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <NumField label="Age" value={form.age} onChange={set('age')} unit="yrs" min={5} max={120} />
          <SelectField label="Sex" value={form.sex} onChange={set('sex')} options={SEX} />
          <NumField label="Height" value={form.height_cm} onChange={set('height_cm')} unit="cm" min={80} max={250} />
          <NumField label="Weight" value={form.weight_kg} onChange={set('weight_kg')} unit="kg" min={20} max={300} />
        </div>

        <div>
          <div className="label">Activity</div>
          <PillGroup options={ACTIVITY} value={form.activity_level} onChange={set('activity_level')} />
        </div>

        <TextField
          label="Allergies"
          placeholder="peanuts, milk, gluten"
          hint="Every meal you log is checked against these."
          value={form.allergies}
          onChange={set('allergies')}
        />
        <TextField label="Conditions" placeholder="high LDL, thyroid" value={form.conditions} onChange={set('conditions')} />
        <TextField label="Diet preferences" placeholder="vegetarian, low-carb" value={form.preferences} onChange={set('preferences')} />
        <TextField label="Anything else?" placeholder="training for a marathon" value={form.goals} onChange={set('goals')} />

        <div className="flex gap-2">
          {dirty && (
            <button className="btn-ghost" onClick={() => setForm(toForm(profile))}>
              Undo
            </button>
          )}
          <button
            onClick={save}
            disabled={!dirty || update.isPending}
            className="btn-primary flex-1"
          >
            {update.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {update.isPending ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
          </button>
        </div>
      </section>

      <RemindersCard />

      {/* Settings */}
      <section className="card p-5 space-y-1">
        <h2 className="font-extrabold text-navy dark:text-white mb-2 flex items-center gap-2">
          <Shield className="w-4 h-4 text-teal" /> Settings
        </h2>
        <Row
          icon={
            voiceOn ? (
              <Volume2 className="w-5 h-5 text-teal" />
            ) : (
              <VolumeX className="w-5 h-5 text-navy/50 dark:text-slate-400" />
            )
          }
          label="Voice"
          hint={voiceOn ? 'Mic and listen buttons shown' : 'Hidden everywhere'}
        >
          <Toggle checked={voiceOn} onChange={toggleVoice} label="Voice" />
        </Row>
        <Row
          icon={
            theme === 'dark' ? (
              <Moon className="w-5 h-5 text-okay" />
            ) : (
              <Sun className="w-5 h-5 text-okay" />
            )
          }
          label="Dark mode"
          hint={theme === 'dark' ? 'On' : 'Off'}
        >
          <Toggle checked={theme === 'dark'} onChange={toggleTheme} label="Dark mode" />
        </Row>
        <Row
          icon={<Smartphone className="w-5 h-5 text-teal" />}
          label="Install the app"
          hint="Opens full-screen, works offline, enables reminders on iPhone"
        >
          <InstallButton className="btn-soft btn-sm" label="Install" />
        </Row>
        <button
          onClick={() => setConfirmChat(true)}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold text-navy/75 dark:text-slate-300 hover:bg-black/[.04] dark:hover:bg-white/[.05]"
        >
          <MessageCircle className="w-5 h-5 text-navy/55 dark:text-slate-400" />
          <div className="text-left flex-1">
            <div>Clear chat history</div>
            <div className="text-xs font-normal text-navy/50 dark:text-slate-500">
              Removes all past coach messages
            </div>
          </div>
        </button>
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold text-danger hover:bg-danger/5"
        >
          <LogOut className="w-5 h-5" />
          <span>Log out</span>
        </button>
      </section>

      <DemoSection />

      <p className="text-[11px] text-center text-navy/50 dark:text-slate-500 px-3 py-2">
        HealthVerse is an educational tool. It does not diagnose conditions,
        prescribe treatment, or replace a doctor. Always consult a qualified
        healthcare professional about medical decisions.
      </p>

      <ConfirmDialog
        open={confirmChat}
        onClose={() => setConfirmChat(false)}
        onConfirm={onClearChat}
        busy={clearChat.isPending}
        danger
        icon={Trash2}
        title="Clear chat history?"
        message="All past coach messages will be deleted. This can't be undone."
        confirmLabel="Clear"
      />
    </Page>
  )
}

/* ─────────────── bits ─────────────── */

function Stat({ label, value, suffix, small, hint }) {
  return (
    <div className="tile p-3 text-center">
      <div className="text-[10px] font-bold uppercase tracking-wider text-navy/50 dark:text-slate-400">
        {label}
      </div>
      <div
        className={`${small ? 'text-sm' : 'text-lg'} font-extrabold text-navy dark:text-white mt-0.5 truncate`}
      >
        {value}
        {suffix && (
          <span className="text-[11px] text-navy/50 dark:text-slate-400 ml-0.5">
            {suffix}
          </span>
        )}
      </div>
      {hint && (
        <div className="text-[10px] text-navy/45 dark:text-slate-500 capitalize">
          {hint}
        </div>
      )}
    </div>
  )
}

function Row({ icon, label, hint, children }) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-3 py-3">
      {icon}
      <div className="text-left flex-1 min-w-0">
        <div className="text-sm font-bold text-navy dark:text-white">{label}</div>
        {hint && <div className="text-xs text-navy/50 dark:text-slate-500">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

/* ─────────────── Reminders & notifications ─────────────── */

function RemindersCard() {
  const toast = useToast()
  const { data: settings, isLoading } = useReminderSettings()
  const saveSettings = useSaveReminderSettings()
  const [support, setSupport] = useState(notificationSupport)
  const [busy, setBusy] = useState(false)
  const [slots, setSlots] = useState([])

  useEffect(() => {
    if (settings?.slots) setSlots(settings.slots)
  }, [settings?.slots])

  const persist = async (patch) => {
    const body = {
      enabled: settings?.enabled ?? false,
      slots,
      tz_offset_minutes: tzOffset(),
      ...patch,
    }
    await saveSettings.mutateAsync(body)
  }

  const turnOn = async () => {
    setBusy(true)
    try {
      await requestPermission()
      let pushed = false
      try {
        pushed = await subscribePush()
      } catch {
        pushed = false
      }
      await persist({ enabled: true })
      setSupport(notificationSupport())
      toast.success(
        pushed
          ? 'Reminders on — they’ll arrive even when HealthVerse is closed.'
          : 'Reminders on — they’ll show while HealthVerse is open.',
      )
    } catch (e) {
      toast.error(e?.message || friendlyError(e))
      setSupport(notificationSupport())
    } finally {
      setBusy(false)
    }
  }

  const turnOff = async () => {
    setBusy(true)
    try {
      await unsubscribePush().catch(() => {})
      await persist({ enabled: false })
      toast.info('Reminders turned off.')
    } catch (e) {
      toast.error(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  const sendTest = async () => {
    try {
      if (settings?.push_configured && settings?.devices > 0) {
        await notificationsApi.test()
      } else {
        await showLocalNotification({
          title: 'HealthVerse 🎉',
          body: 'Notifications are working on this device.',
          url: '/',
          tag: 'healthverse-test',
        })
      }
      toast.success('Test notification sent.')
    } catch (e) {
      toast.error(friendlyError(e))
    }
  }

  const updateSlot = (i, patch) =>
    setSlots((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)))

  const slotsDirty =
    JSON.stringify(slots) !== JSON.stringify(settings?.slots || [])
  const enabled = !!settings?.enabled
  const blocked = support.permission === 'denied'

  return (
    <section id="reminders" className="card p-5 space-y-4 scroll-mt-24">
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-2xl grid place-items-center shrink-0 ${enabled ? 'bg-teal text-white' : 'bg-teal/10 text-teal'}`}
        >
          {enabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
        </div>
        <div className="flex-1">
          <h2 className="font-extrabold text-navy dark:text-white">
            Reminders & notifications
          </h2>
          <p className="text-xs text-navy/55 dark:text-slate-400 mt-0.5">
            Gentle nudges to log meals and check in. Skipped automatically if
            you've already logged that meal.
          </p>
        </div>
        {!isLoading && (
          <Toggle
            checked={enabled}
            disabled={busy || (!enabled && (!support.supported || blocked))}
            onChange={(v) => (v ? turnOn() : turnOff())}
            label="Reminders"
          />
        )}
      </div>

      {support.needsInstall && (
        <div className="rounded-xl bg-okay/10 text-[#9a5b00] dark:text-okay text-xs p-3 flex gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          On iPhone/iPad, install HealthVerse to your Home Screen first
          (Share → Add to Home Screen), then turn reminders on from the app.
        </div>
      )}
      {!support.needsInstall && !support.supported && (
        <p className="text-xs text-navy/55 dark:text-slate-400">
          This browser doesn't support notifications.
        </p>
      )}
      {blocked && (
        <div className="rounded-xl bg-danger/[.06] text-danger text-xs p-3">
          Notifications are blocked for this site. Allow them in your browser's
          site settings, then try again.
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          <div className="skeleton h-11" />
          <div className="skeleton h-11" />
        </div>
      ) : (
        <div className={`space-y-1 ${enabled ? '' : 'opacity-60'}`}>
          {slots.map((slot, i) => {
            const meta = SLOT_META[slot.kind] || {}
            return (
              <div
                key={`${slot.kind}-${i}`}
                className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-black/[.02] dark:hover:bg-white/[.03]"
              >
                <span className="text-lg w-7 text-center">{meta.emoji}</span>
                <span className="flex-1 text-sm font-bold text-navy dark:text-white">
                  {meta.label || slot.kind}
                </span>
                <input
                  type="time"
                  value={slot.time}
                  onChange={(e) => updateSlot(i, { time: e.target.value })}
                  className="input !w-auto !min-h-[38px] !py-1 text-sm tabular-nums"
                  aria-label={`${meta.label} time`}
                />
                <Toggle
                  checked={slot.enabled}
                  onChange={(v) => updateSlot(i, { enabled: v })}
                  label={`${meta.label} reminder`}
                />
              </div>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {slotsDirty && (
          <button
            className="btn-primary btn-sm"
            disabled={saveSettings.isPending}
            onClick={async () => {
              try {
                await persist({})
                toast.success('Reminder times saved.')
              } catch (e) {
                toast.error(friendlyError(e))
              }
            }}
          >
            {saveSettings.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Save times
          </button>
        )}
        {enabled && support.permission === 'granted' && (
          <button className="btn-soft btn-sm" onClick={sendTest}>
            <Send className="w-3.5 h-3.5" /> Send a test
          </button>
        )}
      </div>

      {enabled && settings && (
        <p className="text-[11px] text-navy/45 dark:text-slate-500">
          {settings.push_configured
            ? `Push is on for ${settings.devices} device${settings.devices === 1 ? '' : 's'} — reminders arrive even when the app is closed.`
            : 'Reminders show while HealthVerse is open (the server has no push keys set).'}
        </p>
      )}
    </section>
  )
}

/* ─────────────── Plan generator ─────────────── */

function PlanGenerator() {
  const [open, setOpen] = useState(false)
  const plan = useQuery({
    queryKey: ['insights', 'plan'],
    queryFn: insightsApi.plan,
    enabled: open,
    staleTime: 30 * 60_000,
    retry: 0,
  })

  return (
    <section className="card p-5">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3"
        aria-expanded={open}
      >
        <span className="w-10 h-10 rounded-2xl bg-sun/20 text-[#b97a00] grid place-items-center">
          <Wand2 className="w-5 h-5" />
        </span>
        <span className="flex-1 text-left">
          <span className="block font-extrabold text-navy dark:text-white">
            Your 7-day meal plan
          </span>
          <span className="block text-xs text-navy/55 dark:text-slate-400">
            Built from your goal, allergies and calorie target
          </span>
        </span>
        <ChevronDown
          className={`w-5 h-5 text-navy/40 transition ${open ? 'rotate-180' : ''}`}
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
            <div className="pt-4">
              {plan.isFetching && !plan.data && (
                <div className="flex items-center gap-2 text-sm text-navy/60 dark:text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" /> Building your
                  personalised week…
                </div>
              )}
              {plan.isError && (
                <div className="flex items-start gap-2 text-sm text-danger">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span className="flex-1">{friendlyError(plan.error)}</span>
                  <button
                    onClick={() => plan.refetch()}
                    className="text-xs font-bold underline"
                  >
                    Retry
                  </button>
                </div>
              )}
              {plan.data?.plan && (
                <div className="tile p-4">
                  <div className="flex justify-end -mt-2 -mr-2">
                    <SpeakButton text={plan.data.plan} />
                    <button
                      onClick={() => plan.refetch()}
                      className="btn-ghost btn-icon !w-9 !h-9"
                      aria-label="New plan"
                      disabled={plan.isFetching}
                    >
                      <RefreshCw className={`w-4 h-4 ${plan.isFetching ? 'animate-spin' : ''}`} />
                    </button>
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

function DemoSection() {
  const toast = useToast()
  const qc = useQueryClient()
  const [confirmReset, setConfirmReset] = useState(false)
  const status = useQuery({
    queryKey: ['demo', 'status'],
    queryFn: demoApi.status,
    staleTime: Infinity,
    retry: 0,
  })

  const seed = useMutation({
    mutationFn: demoApi.seed,
    onSuccess: () => {
      toast.success('Demo data loaded. Enjoy the tour!')
      qc.invalidateQueries()
    },
    onError: (e) => toast.error(friendlyError(e)),
  })
  const reset = useMutation({
    mutationFn: demoApi.reset,
    onSuccess: () => {
      setConfirmReset(false)
      toast.success('Meals, logs and reports cleared.')
      qc.invalidateQueries()
    },
    onError: (e) => toast.error(friendlyError(e)),
  })

  if (!status.data?.enabled) return null

  return (
    <section className="card p-5 border !border-teal/20">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles className="w-4 h-4 text-teal" />
        <h2 className="font-extrabold text-navy dark:text-white">Demo mode</h2>
      </div>
      <p className="text-xs text-navy/60 dark:text-slate-400 mb-3">
        Load 6 weeks of sample meals, logs and lab reports to explore Home,
        Progress and Impact at their best. Only works on a fresh account.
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
          onClick={() => setConfirmReset(true)}
          disabled={seed.isPending || reset.isPending}
          className="btn-outline flex-1"
        >
          <RefreshCw className="w-4 h-4" /> Reset data
        </button>
      </div>
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => reset.mutate()}
        busy={reset.isPending}
        danger
        icon={Trash2}
        title="Clear all your health data?"
        message="This deletes ALL meals, daily logs, check-ins and lab reports on this account (demo and real). Your profile and chat stay."
        confirmLabel="Clear data"
      />
    </section>
  )
}
