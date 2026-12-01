import { useEffect, useState } from 'react'
import { isIOS, isStandalone, onInstallAvailable, promptInstall } from '../lib/pwa.js'

/** { canInstall, install, iosHint, installed } for the "Install app" button. */
export function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(null)
  useEffect(() => onInstallAvailable(setPromptEvent), [])
  const installed = isStandalone()
  return {
    canInstall: !!promptEvent && !installed,
    install: promptInstall,
    iosHint: isIOS() && !installed,
    installed,
  }
}
