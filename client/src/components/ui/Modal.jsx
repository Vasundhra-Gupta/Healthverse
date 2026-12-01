import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, X } from 'lucide-react'

/** Bottom sheet on mobile, centered dialog on desktop. Esc / backdrop closes. */
export function Modal({ open, onClose, title, children, size = 'sm' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  const width = size === 'lg' ? 'sm:max-w-xl' : size === 'md' ? 'sm:max-w-md' : 'sm:max-w-sm'
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className={`card w-full ${width} rounded-b-none sm:rounded-b-[1.25rem] p-5 safe-bottom max-h-[88dvh] overflow-y-auto`}
          >
            {title && (
              <div className="flex items-start justify-between gap-3 mb-2">
                <h3 className="font-extrabold text-lg text-navy dark:text-white leading-snug">
                  {title}
                </h3>
                <button
                  onClick={onClose}
                  className="btn-ghost btn-icon !w-9 !h-9 -mr-2 -mt-1"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Yes/no confirmation with a destructive style option. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
  icon: Icon,
}) {
  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title={title}>
      {message && (
        <p className="text-sm text-navy/65 dark:text-slate-400">{message}</p>
      )}
      <div className="flex gap-2 mt-5 justify-end">
        <button onClick={onClose} disabled={busy} className="btn-ghost">
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={busy}
          className={danger ? 'btn-danger' : 'btn-primary'}
        >
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            Icon && <Icon className="w-4 h-4" />
          )}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
