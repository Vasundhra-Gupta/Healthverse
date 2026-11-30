import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Sidebar from './Sidebar.jsx'
import TabBar from './TabBar.jsx'
import DisclaimerBar from './DisclaimerBar.jsx'
import { pageVariants } from '../lib/motion.js'

function PageSkeleton() {
  return (
    <div className="p-4 space-y-3 max-w-3xl mx-auto">
      <div className="skeleton h-6 w-40" />
      <div className="skeleton h-32 w-full rounded-2xl" />
      <div className="skeleton h-20 w-full rounded-2xl" />
      <div className="skeleton h-20 w-full rounded-2xl" />
    </div>
  )
}

export default function AppShell() {
  const location = useLocation()

  return (
    <div className="min-h-dvh flex bg-mint dark:bg-[#071A2F]">
      {/* Desktop sidebar */}
      <Sidebar />

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 md:pl-64">
        <DisclaimerBar />
        <main className="flex-1 overflow-x-hidden pb-24 md:pb-6">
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

        {/* Mobile bottom tab bar */}
        <TabBar />
      </div>
    </div>
  )
}
