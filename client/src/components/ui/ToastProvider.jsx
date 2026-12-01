import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'

const ToastCtx = createContext(null)
export const useToast = () => useContext(ToastCtx)

const ICONS = {
  success: <CheckCircle2 className="w-5 h-5 text-great" />,
  error: <AlertTriangle className="w-5 h-5 text-danger" />,
  info: <Info className="w-5 h-5 text-teal" />,
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const push = useCallback((message, opts = {}) => {
    const id = Math.random().toString(36).slice(2)
    const t = { id, message, type: opts.type || 'info', retry: opts.retry }
    setToasts((cur) => [...cur, t])
    setTimeout(
      () => setToasts((cur) => cur.filter((x) => x.id !== id)),
      opts.duration || (opts.retry ? 7000 : 4200),
    )
  }, [])
  const remove = useCallback(
    (id) => setToasts((c) => c.filter((t) => t.id !== id)),
    [],
  )
  // Stable object: pages put `toast` in effect deps without re-running them
  const api = useMemo(
    () => ({
      toast: push,
      success: (m, o) => push(m, { ...o, type: 'success' }),
      error: (m, o) => push(m, { ...o, type: 'error' }),
      info: (m, o) => push(m, { ...o, type: 'info' }),
    }),
    [push],
  )
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div
        className="fixed inset-x-0 top-3 z-[80] flex flex-col items-center gap-2 px-3 pointer-events-none"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              className="pointer-events-auto max-w-md w-full card px-4 py-3 flex items-start gap-3"
            >
              {ICONS[t.type]}
              <div className="flex-1 text-sm text-navy dark:text-slate-100">
                {t.message}
              </div>
              {t.retry && (
                <button
                  className="text-teal text-sm font-semibold"
                  onClick={() => {
                    t.retry()
                    remove(t.id)
                  }}
                >
                  Retry
                </button>
              )}
              <button
                aria-label="Dismiss"
                onClick={() => remove(t.id)}
                className="text-navy/40 dark:text-white/40"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}
