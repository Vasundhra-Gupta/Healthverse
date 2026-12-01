// Service-worker registration + install prompt plumbing.

let deferredPrompt = null
const listeners = new Set()
const emit = () => listeners.forEach((fn) => fn(deferredPrompt))

export function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/**
 * Registers /sw.js. Only in production builds by default (a caching SW makes
 * hot-reload confusing). Set VITE_SW_DEV=true to test push/offline in dev.
 */
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  const enabled = import.meta.env.PROD || import.meta.env.VITE_SW_DEV === 'true'
  if (!enabled) return
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch((e) => console.warn('Service worker registration failed', e))
  })
}

export async function getRegistration() {
  if (!('serviceWorker' in navigator)) return null
  const existing = await navigator.serviceWorker.getRegistration()
  if (existing) return existing
  // Give a just-loaded page a moment to finish registering
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((r) => setTimeout(() => r(null), 4000)),
  ])
}

// ── Install prompt (Chrome / Edge / Android) ──
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferredPrompt = e
  emit()
})
window.addEventListener('appinstalled', () => {
  deferredPrompt = null
  emit()
})

export function onInstallAvailable(fn) {
  listeners.add(fn)
  fn(deferredPrompt)
  return () => listeners.delete(fn)
}

export async function promptInstall() {
  if (!deferredPrompt) return false
  deferredPrompt.prompt()
  const choice = await deferredPrompt.userChoice
  deferredPrompt = null
  emit()
  return choice?.outcome === 'accepted'
}
