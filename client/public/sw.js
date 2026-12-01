/* HealthVerse service worker.
 * - App shell + static assets are cached so the app opens instantly and the shell works offline.
 * - API calls (cross-origin / non-GET) are NEVER cached: health data must always be live.
 * - Shows Web Push notifications and local reminders posted from the page.
 * Bump CACHE_VERSION to make every client drop old caches.
 */
const CACHE_VERSION = 'v2.1.0'
const CACHE = `healthverse-${CACHE_VERSION}`
const PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]
const ICON = '/icons/icon-192.png'
const BADGE = '/icons/badge-mono-96.png'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('healthverse-') && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  // Only same-origin GETs. The API lives on another origin and is never cached.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  // Page navigations: network first, fall back to the cached SPA shell offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put('/', copy))
          }
          return res
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  // Static assets (hashed JS/CSS, icons, fonts): cache first, fill on miss.
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        }),
    ),
  )
})

function show(data) {
  return self.registration.showNotification(data.title || 'HealthVerse', {
    body: data.body || '',
    icon: ICON,
    badge: BADGE,
    tag: data.tag || 'healthverse',
    renotify: true,
    data: { url: data.url || '/' },
    actions: data.url?.startsWith('/meals')
      ? [{ action: 'open', title: 'Log now' }]
      : [],
  })
}

// ---- Web Push (sent by the server's reminder job) ----
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(show(data))
})

// ---- Local reminders / test notifications posted by the page ----
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SHOW_NOTIFICATION') {
    event.waitUntil(show(event.data.payload || {}))
  }
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = event.notification.data?.url || '/'
  const target = new URL(path, self.location.origin).href
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windows) => {
        for (const w of windows) {
          if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
            if ('navigate' in w) w.navigate(target)
            return w.focus()
          }
        }
        return self.clients.openWindow(target)
      }),
  )
})
