import { NavLink, useNavigate } from 'react-router-dom'
import {
  Home,
  Camera,
  MessageCircleHeart,
  TrendingUp,
  User,
  FileText,
  Activity,
  Sparkles,
  LogOut,
  Sun,
  Moon,
} from 'lucide-react'
import { useTheme } from '../hooks/useTheme.js'
import { logout } from '../hooks/useAuth.js'
import { motion } from 'framer-motion'

const MAIN = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/meals', label: 'Meals', icon: Camera },
  { to: '/coach', label: 'Coach', icon: MessageCircleHeart },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/profile', label: 'You', icon: User },
]

const SECONDARY = [
  { to: '/checkins', label: 'Check-ins', icon: Activity },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/impact', label: 'Impact', icon: Sparkles },
]

function Item({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition
         ${
           isActive
             ? 'bg-teal text-white shadow-soft'
             : 'text-navy/70 dark:text-slate-300 hover:bg-black/[.04] dark:hover:bg-white/[.05]'
         }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={`w-5 h-5 ${isActive ? 'text-white' : 'text-teal'}`}
          />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  )
}

export default function Sidebar() {
  const { theme, toggle } = useTheme()
  return (
    <aside className="hidden md:flex flex-col fixed inset-y-0 left-0 w-64 bg-white/70 dark:bg-[#0B1F38] backdrop-blur border-r border-black/[.04] dark:border-white/[.06] z-40">
      {/* Brand */}
      <div className="px-5 pt-6 pb-4 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-teal to-teal-600 grid place-items-center text-white font-extrabold shadow-soft">
          H
        </div>
        <div>
          <div className="font-extrabold leading-none">HealthVerse</div>
          <div className="text-[11px] text-navy/50 dark:text-slate-400 mt-0.5">
            your caring coach
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {MAIN.map((i) => (
          <Item key={i.to} {...i} />
        ))}
        <div className="pt-4 pb-1 px-3 text-[11px] font-bold uppercase tracking-wider text-navy/40 dark:text-slate-500">
          Insights
        </div>
        {SECONDARY.map((i) => (
          <Item key={i.to} {...i} />
        ))}
      </nav>

      <div className="px-3 pb-4 space-y-1">
        <button
          onClick={toggle}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy/70 dark:text-slate-300 hover:bg-black/[.04] dark:hover:bg-white/[.05]"
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5 text-okay" />
          ) : (
            <Moon className="w-5 h-5 text-navy/60" />
          )}
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-danger/80 hover:bg-danger/5"
        >
          <LogOut className="w-5 h-5" /> <span>Log out</span>
        </button>
      </div>
    </aside>
  )
}
