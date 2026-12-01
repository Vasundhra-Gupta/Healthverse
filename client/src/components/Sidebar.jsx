import { NavLink } from 'react-router-dom'
import {
  Home,
  Utensils,
  MessageCircleHeart,
  TrendingUp,
  User,
  FileText,
  Activity,
  Sparkles,
  LogOut,
  Sun,
  Moon,
  Plus,
} from 'lucide-react'
import { useTheme } from '../hooks/useTheme.js'
import { logout } from '../hooks/useAuth.js'
import { Logo } from './Logo.jsx'
import InstallButton from './InstallButton.jsx'

export const MAIN_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/meals', label: 'Meals', icon: Utensils },
  { to: '/coach', label: 'Coach', icon: MessageCircleHeart },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/profile', label: 'You', icon: User },
]

export const INSIGHT_NAV = [
  { to: '/checkins', label: 'Check-ins', icon: Activity },
  { to: '/reports', label: 'Lab reports', icon: FileText },
  { to: '/impact', label: 'Impact', icon: Sparkles },
]

function Item({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition
         ${
           isActive
             ? 'bg-teal text-white shadow-glow'
             : 'text-navy/70 dark:text-slate-300 hover:bg-black/[.04] dark:hover:bg-white/[.05]'
         }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={`w-5 h-5 transition ${isActive ? 'text-white' : 'text-teal group-hover:scale-110'}`}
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
    <aside className="hidden md:flex flex-col fixed inset-y-0 left-0 w-64 bg-white/75 dark:bg-[#0B1F38]/85 backdrop-blur-xl border-r border-black/[.05] dark:border-white/[.06] z-40">
      <div className="px-5 pt-6 pb-5">
        <Logo size={40} tagline />
      </div>

      <div className="px-3 pb-3">
        <NavLink to="/meals/new" className="btn-primary w-full">
          <Plus className="w-4 h-4" /> Log a meal
        </NavLink>
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto" aria-label="Main">
        {MAIN_NAV.map((i) => (
          <Item key={i.to} {...i} />
        ))}
        <div className="pt-5 pb-1 px-3 section-title">Insights</div>
        {INSIGHT_NAV.map((i) => (
          <Item key={i.to} {...i} />
        ))}
      </nav>

      <div className="px-3 pb-4 pt-2 space-y-1 border-t border-black/[.05] dark:border-white/[.06]">
        <div className="pt-2">
          <InstallButton className="btn-soft w-full mb-2" />
        </div>
        <button
          onClick={toggle}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-navy/70 dark:text-slate-300 hover:bg-black/[.04] dark:hover:bg-white/[.05]"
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
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-danger/85 hover:bg-danger/5"
        >
          <LogOut className="w-5 h-5" /> <span>Log out</span>
        </button>
      </div>
    </aside>
  )
}
