import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, Lock, User, ArrowRight, Loader2 } from 'lucide-react'
import { useRegister } from '../hooks/useAuth.js'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'

export default function Register() {
  const nav = useNavigate()
  const toast = useToast()
  const register = useRegister()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState(null)

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) return setErr('What should we call you?')
    if (!/\S+@\S+\.\S+/.test(form.email))
      return setErr('That email doesn\u2019t look right.')
    if (form.password.length < 6)
      return setErr('Password needs at least 6 characters.')
    try {
      await register.mutateAsync(form)
      localStorage.removeItem('hv_onboarded')
      nav('/onboarding', { replace: true })
    } catch (e) {
      setErr(friendlyError(e))
      if (e.status === 503) toast.error(friendlyError(e), { retry: submit })
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center p-6 bg-gradient-to-br from-mint to-teal-50 dark:from-[#071A2F] dark:to-[#0B1F38]">
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md card p-6 space-y-4"
      >
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-teal to-teal-600 grid place-items-center text-white font-extrabold shadow-soft">
            H
          </div>
          <h1 className="text-2xl font-extrabold text-navy dark:text-white mt-3">
            Let's get to know you
          </h1>
          <p className="text-sm text-navy/60 dark:text-slate-400 mt-1">
            A few details to personalise your plan.
          </p>
        </div>

        <Field
          icon={<User className="w-4 h-4 text-teal" />}
          label="Your name"
          value={form.name}
          onChange={set('name')}
          autoComplete="name"
        />
        <Field
          icon={<Mail className="w-4 h-4 text-teal" />}
          label="Email"
          type="email"
          value={form.email}
          onChange={set('email')}
          autoComplete="email"
        />
        <Field
          icon={<Lock className="w-4 h-4 text-teal" />}
          label="Password (min 6)"
          type="password"
          value={form.password}
          onChange={set('password')}
          autoComplete="new-password"
        />

        {err && (
          <p className="text-sm text-danger bg-danger/5 rounded-xl p-2.5">
            {err}
          </p>
        )}

        <button
          type="submit"
          disabled={register.isPending}
          className="btn-primary w-full"
        >
          {register.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ArrowRight className="w-4 h-4" />
          )}
          {register.isPending ? 'Creating…' : 'Create account'}
        </button>

        <p className="text-xs text-center text-navy/50 dark:text-slate-400">
          By continuing you agree that HealthVerse is educational only and never
          replaces a doctor.
        </p>

        <p className="text-sm text-center text-navy/60 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-teal font-semibold">
            Sign in
          </Link>
        </p>
      </motion.form>
    </div>
  )
}

function Field({ icon, label, type = 'text', value, onChange, autoComplete }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">
        {label}
      </span>
      <div className="mt-1 flex items-center gap-2 rounded-xl border border-black/[.06] dark:border-white/[.08] bg-white dark:bg-white/[.04] px-3 min-h-[44px] focus-within:ring-2 focus-within:ring-teal/40">
        {icon}
        <input
          type={type}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 bg-transparent outline-none text-sm py-2"
        />
      </div>
    </label>
  )
}
