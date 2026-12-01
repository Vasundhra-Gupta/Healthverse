import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Home, Utensils, MessageCircleHeart, TrendingUp, Plus } from 'lucide-react'

const LEFT = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/meals', label: 'Meals', icon: Utensils },
]
const RIGHT = [
  { to: '/coach', label: 'Coach', icon: MessageCircleHeart },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
]

function Tab({ to, label, icon: Icon, end }) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          `relative flex flex-col items-center gap-1 pt-2 pb-1.5 min-h-[58px] text-[11px] font-bold transition
           ${isActive ? 'text-teal' : 'text-navy/50 dark:text-slate-400'}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId="tab-pill"
                className="absolute top-0 w-8 h-1 rounded-b-full bg-teal"
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              />
            )}
            <Icon className="w-[22px] h-[22px] mt-0.5" strokeWidth={isActive ? 2.4 : 2} />
            <span>{label}</span>
          </>
        )}
      </NavLink>
    </li>
  )
}

export default function TabBar() {
  const { pathname } = useLocation()
  if (pathname === '/meals/new') return null
  return (
    <nav
      aria-label="Main navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/92 dark:bg-[#0B1F38]/92 backdrop-blur-xl border-t border-black/[.06] dark:border-white/[.08] safe-bottom"
    >
      <ul className="grid grid-cols-5 items-end">
        {LEFT.map((t) => (
          <Tab key={t.to} {...t} />
        ))}
        <li className="flex justify-center">
          <NavLink
            to="/meals/new"
            aria-label="Log a meal"
            className="-mt-6 w-14 h-14 rounded-2xl hero-gradient text-white grid place-items-center shadow-glow ring-4 ring-mint dark:ring-ink active:scale-95 transition"
          >
            <Plus className="w-7 h-7" strokeWidth={2.6} />
          </NavLink>
        </li>
        {RIGHT.map((t) => (
          <Tab key={t.to} {...t} />
        ))}
      </ul>
    </nav>
  )
}
