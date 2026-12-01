import { useState } from 'react'
import { Download, Share, PlusSquare } from 'lucide-react'
import { useInstallPrompt } from '../hooks/useInstallPrompt.js'
import { Modal } from './ui/Modal.jsx'

/**
 * "Install app" — uses the browser prompt on Chrome/Edge/Android, and shows
 * Add-to-Home-Screen steps on iPhone/iPad (Safari has no install event).
 */
export default function InstallButton({ className = 'btn-soft w-full', label = 'Install app' }) {
  const { canInstall, install, iosHint, installed } = useInstallPrompt()
  const [showIos, setShowIos] = useState(false)
  if (installed || (!canInstall && !iosHint)) return null

  return (
    <>
      <button
        className={className}
        onClick={() => (canInstall ? install() : setShowIos(true))}
      >
        <Download className="w-4 h-4" /> {label}
      </button>
      <Modal open={showIos} onClose={() => setShowIos(false)} title="Add HealthVerse to your Home Screen">
        <ol className="space-y-3 text-sm text-navy/75 dark:text-slate-300 mt-1">
          <li className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-teal/10 text-teal grid place-items-center shrink-0">
              <Share className="w-4 h-4" />
            </span>
            Tap the <b>Share</b> button in Safari's toolbar.
          </li>
          <li className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-teal/10 text-teal grid place-items-center shrink-0">
              <PlusSquare className="w-4 h-4" />
            </span>
            Choose <b>Add to Home Screen</b>, then <b>Add</b>.
          </li>
        </ol>
        <p className="text-xs text-navy/50 dark:text-slate-500 mt-4">
          On iPhone, reminders and notifications only work from the installed app.
        </p>
      </Modal>
    </>
  )
}
