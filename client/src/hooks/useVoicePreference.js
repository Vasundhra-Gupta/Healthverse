import { useCallback, useSyncExternalStore } from 'react'

// Shared store so the Profile toggle instantly shows/hides every mic button.
const listeners = new Set()
let enabled = (() => {
  try {
    return localStorage.getItem('hv_voice') !== 'off'
  } catch {
    return true
  }
})()

function setEnabledValue(v) {
  enabled = !!v
  try {
    localStorage.setItem('hv_voice', enabled ? 'on' : 'off')
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn())
}

const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useVoicePreference() {
  const value = useSyncExternalStore(subscribe, () => enabled)
  const toggle = useCallback(() => setEnabledValue(!enabled), [])
  return { enabled: value, setEnabled: setEnabledValue, toggle }
}
