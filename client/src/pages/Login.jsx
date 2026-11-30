import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Mail, Lock, ArrowRight, Loader2, Sparkles, Heart, Activity } from 'lucide-react'
import { useLogin } from '../hooks/useAuth.js'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'

export default function Login() {
  const nav = useNavigate()
  const toast = useToast()
  const login = useLogin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setErr(null)
    if (!email || !password) return setErr('Enter your email and password.')
    try {
      await login.mutateAsync({ email, password })
      const profile = JSON.parse(localStorage.getItem('hv_onboarded') || 'false')
      nav(profile ? '/' : '/onboarding', { replace: true })
    } catch (e) {
      setErr(friendlyError(e))
      if (e.status === 503) toast.error(friendlyError(e), { retry: submit })
    }
  }

  return (
    <div className="min-h-dvh grid md:grid-cols-2 bg-mint dark:bg-[#071A2F]">
      <BrandPanel />
      <div className="flex items-center justify-center p-6">
        <motion.form
          onSubmit={submit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm card p-6 space-y-4"
        >
          <div>
            <h1 className="text-2xl font-extrabold text-navy dark:text-white">Welcome back</h1>
            <p className="text-sm text-navy/60 dark:text-slate-400 mt-1">Sign in to keep your streak alive.</p>
          </div>

          <Field
            icon={<Mail className="w-4 h-4 text-teal" />}
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="Enter email"
            value={email}
            onChange={setEmail}
          />
          <Field
            icon={<Lock className="w-4 h-4 text-teal" />}
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />

          {err && <p className="text-sm text-danger bg-danger/5 rounded-xl p-2.5">{err}</p>}

          <button type="submit" disabled={login.isPending} className="btn-primary w-full ">
            {login.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="text-sm text-center text-navy/60 dark:text-slate-400">
            New here? <Link to="/register" className="text-teal font-semibold">Create an account</Link>
          </p>
        </motion.form>
      </div>
    </div>
  )
}

function Field({ icon, label, type, value, onChange, autoComplete }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-navy/70 dark:text-slate-300">{label}</span>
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

function BrandPanel() {
  return (
    <div className="hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-teal to-teal-700 text-white relative overflow-hidden">
      <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/10" />
      <div className="absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-white/10" />
      <div className="relative z-10 flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-2xl bg-white/20 grid place-items-center font-extrabold">H</div>
        <span className="font-extrabold text-lg">HealthVerse</span>
      </div>
      <div className="relative z-10 max-w-sm space-y-5">
        <h2 className="text-3xl font-extrabold leading-tight">
          Your caring health coach that <span className="underline decoration-white/40">remembers you</span>.
        </h2>
        <ul className="space-y-3 text-sm">
          <Feature icon={Sparkles} title="Snap a meal, get an honest verdict">
            Explained scores, real reasons, next-time swaps.
          </Feature>
          <Feature icon={Heart} title="Connects habits to your lab results">
            See how food, sleep and movement move your numbers.
          </Feature>
          <Feature icon={Activity} title="Reaches out first">
            Small daily check-ins. Never shame, always supportive.
          </Feature>
        </ul>
      </div>
      <p className="relative z-10 text-xs text-white/70">
        Educational information, not medical advice.
      </p>
    </div>
  )
}

function Feature({ icon: Icon, title, children }) {
  return (
    <li className="flex gap-3">
      <div className="w-8 h-8 rounded-xl bg-white/15 grid place-items-center shrink-0">
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-white/80 text-xs mt-0.5">{children}</div>
      </div>
    </li>
  )
}