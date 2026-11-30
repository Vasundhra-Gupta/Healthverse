import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Home,
  Camera,
  MessageCircleHeart,
  TrendingUp,
  User,
} from 'lucide-react'

const TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/meals', label: 'Meals', icon: Camera },
  { to: '/coach', label: 'Coach', icon: MessageCircleHeart },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/profile', label: 'You', icon: User },
]

export default function TabBar() {
  return (
    <nav
      aria-label="Main navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0B1F38]/95 backdrop-blur border-t border-black/[.06] dark:border-white/[.08]"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0px)' }}
    >
      <ul className="grid grid-cols-5">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-1 py-2 min-h-[56px] text-[11px] font-semibold transition
                 ${isActive ? 'text-teal' : 'text-navy/55 dark:text-slate-400'}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="tab-pill"
                      className="absolute -top-0.5 w-10 h-1 rounded-full bg-teal"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 30,
                      }}
                    />
                  )}
                  <Icon className="w-5 h-5 mt-1" />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
