import { Suspense } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Sidebar from './Sidebar.jsx'
import TabBar from './TabBar.jsx'
import DisclaimerBar from './DisclaimerBar.jsx'
import NotificationBell from './NotificationBell.jsx'
import ReminderManager from './ReminderManager.jsx'
import { LogoMark } from './Logo.jsx'
import { pageVariants } from '../lib/motion.js'
import { useProfile } from '../hooks/useAuth.js'
import { initials } from '../lib/format.js'

function PageSkeleton() {
  return (
    <div className="p-4 md:p-6 space-y-3 max-w-3xl mx-auto">
      <div className="skeleton h-7 w-44" />
      <div className="skeleton h-36 w-full rounded-2xl" />
      <div className="skeleton h-20 w-full rounded-2xl" />
      <div className="skeleton h-20 w-full rounded-2xl" />
    </div>
  )
}

function Avatar() {
  const { data: profile } = useProfile()
  return (
    <Link
      to="/profile"
      aria-label="Your profile"
      className="w-10 h-10 rounded-full hero-gradient text-white grid place-items-center font-extrabold text-sm shadow-soft ring-2 ring-white dark:ring-ink-card"
    >
      {initials(profile?.name || profile?.email)}
    </Link>
  )
}

/** Mobile header: logo, bell, avatar. Desktop: bell + avatar pinned top-right. */
function TopBar() {
  return (
    <>
      <header
        className="md:hidden sticky top-0 z-30 bg-mint/85 dark:bg-ink/85 backdrop-blur-xl border-b border-black/[.04] dark:border-white/[.05]"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="h-14 px-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2" aria-label="HealthVerse home">
            <LogoMark size={32} />
            <span className="font-extrabold text-[17px] tracking-tight text-navy dark:text-white">
              Health<span className="text-teal">Verse</span>
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <Avatar />
          </div>
        </div>
      </header>
      <div className="hidden md:block sticky top-0 z-30 pointer-events-none">
        <div className="max-w-5xl mx-auto px-6 pt-4 flex justify-end">
          <div className="pointer-events-auto flex items-center gap-1.5 card !rounded-full p-1.5">
            <NotificationBell />
            <Avatar />
          </div>
        </div>
      </div>
    </>
  )
}

export default function AppShell() {
  const location = useLocation()

  return (
    <div className="min-h-dvh flex">
      <ReminderManager />
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 md:pl-64">
        <TopBar />
        <main className="flex-1 overflow-x-clip pb-28 md:pb-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              variants={pageVariants}
              initial="initial"
              animate="enter"
              exit="exit"
              className="min-h-full"
            >
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
        <DisclaimerBar />
        <TabBar />
      </div>
    </div>
  )
}
