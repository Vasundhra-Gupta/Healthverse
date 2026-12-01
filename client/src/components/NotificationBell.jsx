import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  Activity,
  Camera,
  Flame,
  FileText,
  PartyPopper,
  Droplets,
  UserRound,
  Settings2,
  CheckCheck,
} from 'lucide-react'
import { useInbox } from '../hooks/useNotifications.js'

const ICONS = {
  checkin: Activity,
  meal: Camera,
  streak: Flame,
  report: FileText,
  celebrate: PartyPopper,
  water: Droplets,
  profile: UserRound,
}
const TONES = {
  checkin: 'bg-teal/12 text-teal',
  meal: 'bg-sun/20 text-[#b97a00]',
  streak: 'bg-needs/12 text-needs',
  report: 'bg-sleep/12 text-sleep',
  celebrate: 'bg-great/12 text-great',
  water: 'bg-sky-500/12 text-sky-600',
  profile: 'bg-navy/8 text-navy dark:text-slate-200',
}

export default function NotificationBell({ align = 'right' }) {
  const nav = useNavigate()
  const { items, unread, markAllRead, isLoading } = useInbox()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const toggle = () => {
    setOpen((o) => !o)
    if (!open && unread) setTimeout(markAllRead, 1200)
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={toggle}
        className="btn-ghost btn-icon relative"
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-needs text-white text-[10px] font-extrabold grid place-items-center ring-2 ring-mint dark:ring-ink">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className={`absolute z-50 mt-2 w-[min(22rem,calc(100vw-1.5rem))] card p-2 ${
              align === 'left' ? 'left-0' : 'right-0'
            }`}
          >
            <div className="flex items-center justify-between px-2 pt-1 pb-2">
              <div className="font-extrabold text-sm text-navy dark:text-white">
                Notifications
              </div>
              <button
                onClick={() => {
                  setOpen(false)
                  nav('/profile#reminders')
                }}
                className="btn-ghost btn-sm !min-h-[30px] text-xs"
              >
                <Settings2 className="w-3.5 h-3.5" /> Reminders
              </button>
            </div>

            {isLoading && (
              <div className="space-y-2 p-2">
                <div className="skeleton h-12" />
                <div className="skeleton h-12" />
              </div>
            )}

            {!isLoading && items.length === 0 && (
              <div className="px-3 py-8 text-center">
                <CheckCheck className="w-8 h-8 mx-auto text-great" />
                <div className="font-bold text-sm mt-2 text-navy dark:text-white">
                  You're all caught up
                </div>
                <p className="text-xs text-navy/55 dark:text-slate-400 mt-0.5">
                  Your coach will nudge you here.
                </p>
              </div>
            )}

            <ul className="max-h-[60vh] overflow-y-auto">
              {items.map((n) => {
                const Icon = ICONS[n.type] || Bell
                return (
                  <li key={n.key}>
                    <button
                      onClick={() => {
                        setOpen(false)
                        if (n.cta?.route) nav(n.cta.route)
                      }}
                      className="w-full text-left flex items-start gap-3 rounded-xl p-2.5 hover:bg-black/[.035] dark:hover:bg-white/[.05] transition"
                    >
                      <span
                        className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${TONES[n.type] || TONES.checkin}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-navy dark:text-white truncate">
                            {n.title}
                          </span>
                          {!n.read && (
                            <span className="w-1.5 h-1.5 rounded-full bg-teal shrink-0" />
                          )}
                        </span>
                        <span className="block text-xs text-navy/60 dark:text-slate-400 mt-0.5">
                          {n.message}
                        </span>
                        {n.cta?.label && (
                          <span className="block text-xs font-bold text-teal mt-1">
                            {n.cta.label} →
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
