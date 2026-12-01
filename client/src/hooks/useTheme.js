import { useCallback, useSyncExternalStore } from 'react'

// One shared theme store, so every component that calls useTheme() stays in
// sync (the sidebar toggle and the Profile toggle used to disagree).
const listeners = new Set()

function getInitialTheme() {
  try {
    const stored = localStorage.getItem('hv_theme')
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    /* ignore */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

let current = getInitialTheme()

function apply(theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#071A2F' : '#F3F9F8')
}
apply(current)

function setThemeValue(theme) {
  current = theme
  try {
    localStorage.setItem('hv_theme', theme)
  } catch {
    /* ignore */
  }
  apply(theme)
  listeners.forEach((fn) => fn())
}

const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, () => current)
  const toggle = useCallback(
    () => setThemeValue(current === 'dark' ? 'light' : 'dark'),
    [],
  )
  return { theme, setTheme: setThemeValue, toggle }
}
