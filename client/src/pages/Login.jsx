import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  Camera,
  HeartPulse,
  BellRing,
  Eye,
  EyeOff,
} from 'lucide-react'
import { useLogin } from '../hooks/useAuth.js'
import { authApi } from '../api/resources.js'
import { useToast } from '../components/ui/ToastProvider.jsx'
import { friendlyError } from '../api/client.js'
import { TextField } from '../components/ui/Field.jsx'
import { Logo } from '../components/Logo.jsx'

export default function Login() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const toast = useToast()
  const login = useLogin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState(null)

  const signIn = async () => {
    setErr(null)
    if (!email.trim() || !password) return setErr('Enter your email and password.')
    try {
      await login.mutateAsync({ email, password })
      // The server knows if onboarding is done — works on any device
      let complete = true
      try {
        complete = !!(await authApi.profile())?.goal_type
      } catch {
        /* fall through to home */
      }
      const next = params.get('next')
      nav(!complete ? '/onboarding' : next?.startsWith('/') ? next : '/', {
        replace: true,
      })
    } catch (e) {
      setErr(friendlyError(e))
      if (e.status === 503 || e.status === 0)
        toast.error(friendlyError(e), { retry: signIn })
    }
  }

  return (
    <div className="min-h-dvh grid md:grid-cols-2">
      <BrandPanel />
      <div className="flex flex-col items-center justify-center p-6">
        <div className="md:hidden mb-6">
          <Logo size={48} tagline />
        </div>
        <motion.form
          onSubmit={(e) => {
            e.preventDefault()
            signIn()
          }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm card p-6 sm:p-7 space-y-4"
          noValidate
        >
          <div>
            <h1 className="text-2xl font-extrabold text-navy dark:text-white tracking-tight">
              Welcome back
            </h1>
            <p className="text-sm text-navy/60 dark:text-slate-400 mt-1">
              Sign in to keep your streak alive.
            </p>
          </div>

          <TextField
            icon={<Mail className="w-4 h-4 text-teal shrink-0" />}
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={setEmail}
          />
          <TextField
            icon={<Lock className="w-4 h-4 text-teal shrink-0" />}
            label="Password"
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={setPassword}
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

          {err && (
            <p role="alert" className="text-sm text-danger bg-danger/[.06] rounded-xl p-2.5">
              {err}
            </p>
          )}

          <button type="submit" disabled={login.isPending} className="btn-primary w-full">
            {login.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRight className="w-4 h-4" />
            )}
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="text-sm text-center text-navy/60 dark:text-slate-400">
            New here?{' '}
            <Link to="/register" className="text-teal font-bold">
              Create an account
            </Link>
          </p>
        </motion.form>
        <p className="text-[11px] text-navy/45 dark:text-slate-500 mt-6 text-center max-w-xs">
          Educational information, not medical advice.
        </p>
      </div>
    </div>
  )
}

function BrandPanel() {
  return (
    <div className="hidden md:flex flex-col justify-between p-10 hero-gradient text-white relative overflow-hidden">
      <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full border-[28px] border-white/10" />
      <div className="absolute -bottom-28 -left-20 w-72 h-72 rounded-full bg-white/10" />
      <div className="relative z-10">
        <Logo size={44} light />
      </div>
      <div className="relative z-10 max-w-sm space-y-6">
        <h2 className="text-[34px] font-extrabold leading-tight tracking-tight">
          Your caring health coach that{' '}
          <span className="underline decoration-sun decoration-4 underline-offset-4">
            remembers you
          </span>
          .
        </h2>
        <ul className="space-y-4 text-sm">
          <Feature icon={Camera} title="Snap a meal, get an honest verdict">
            Explained scores, real reasons, next-time swaps — 180+ Indian foods built in.
          </Feature>
          <Feature icon={HeartPulse} title="Connects habits to your lab results">
            See how food, sleep and movement move your numbers.
          </Feature>
          <Feature icon={BellRing} title="Reaches out first">
            Gentle reminders and daily check-ins. Never shame, always supportive.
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
      <div className="w-9 h-9 rounded-xl bg-white/15 grid place-items-center shrink-0">
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <div className="font-bold">{title}</div>
        <div className="text-white/80 text-xs mt-0.5">{children}</div>
      </div>
    </li>
  )
}
