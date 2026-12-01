import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, Lock, User, ArrowRight, Loader2, Eye, EyeOff } from 'lucide-react'
import { useRegister } from '../hooks/useAuth.js'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'
import { TextField } from '../components/ui/Field.jsx'
import { Logo } from '../components/Logo.jsx'

export default function Register() {
  const nav = useNavigate()
  const toast = useToast()
  const register = useRegister()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [show, setShow] = useState(false)
  const [err, setErr] = useState(null)

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))

  const create = async () => {
    setErr(null)
    if (!form.name.trim()) return setErr('What should we call you?')
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
      return setErr('That email doesn’t look right.')
    if (form.password.length < 6)
      return setErr('Password needs at least 6 characters.')
    try {
      await register.mutateAsync(form)
      nav('/onboarding', { replace: true })
    } catch (e) {
      setErr(friendlyError(e))
      if (e.status === 503 || e.status === 0)
        toast.error(friendlyError(e), { retry: create })
    }
  }

  const strength =
    form.password.length === 0
      ? 0
      : form.password.length < 6
        ? 1
        : /[0-9]/.test(form.password) && /[A-Za-z]/.test(form.password) && form.password.length >= 8
          ? 3
          : 2

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6">
      <div className="mb-6">
        <Logo size={48} tagline />
      </div>
      <motion.form
        onSubmit={(e) => {
          e.preventDefault()
          create()
        }}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md card p-6 sm:p-7 space-y-4"
        noValidate
      >
        <div>
          <h1 className="text-2xl font-extrabold text-navy dark:text-white tracking-tight">
            Let's get to know you
          </h1>
          <p className="text-sm text-navy/60 dark:text-slate-400 mt-1">
            Create your account — it takes 30 seconds.
          </p>
        </div>

        <TextField
          icon={<User className="w-4 h-4 text-teal shrink-0" />}
          label="Your name"
          placeholder="Your name"
          value={form.name}
          onChange={set('name')}
          autoComplete="name"
        />
        <TextField
          icon={<Mail className="w-4 h-4 text-teal shrink-0" />}
          label="Email"
          type="email"
          inputMode="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={set('email')}
          autoComplete="email"
        />
        <div>
          <TextField
            icon={<Lock className="w-4 h-4 text-teal shrink-0" />}
            label="Password"
            type={show ? 'text' : 'password'}
            placeholder="At least 6 characters"
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            unit={
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="grid place-items-center"
              >
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />
          <div className="flex gap-1 mt-2" aria-hidden>
            {[1, 2, 3].map((i) => (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full transition ${
                  strength >= i
                    ? ['', 'bg-needs', 'bg-okay', 'bg-great'][strength]
                    : 'bg-black/[.08] dark:bg-white/[.1]'
                }`}
              />
            ))}
          </div>
        </div>

        {err && (
          <p role="alert" className="text-sm text-danger bg-danger/[.06] rounded-xl p-2.5">
            {err}
          </p>
        )}

        <button type="submit" disabled={register.isPending} className="btn-primary w-full">
          {register.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ArrowRight className="w-4 h-4" />
          )}
          {register.isPending ? 'Creating…' : 'Create account'}
        </button>

        <p className="text-xs text-center text-navy/50 dark:text-slate-400">
          HealthVerse is educational only and never replaces a doctor.
        </p>

        <p className="text-sm text-center text-navy/60 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-teal font-bold">
            Sign in
          </Link>
        </p>
      </motion.form>
    </div>
  )
}
