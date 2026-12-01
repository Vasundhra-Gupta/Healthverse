// Browser notifications: permission, Web Push subscription, and local reminders.
//
// Two delivery paths:
//  1. Web Push — the server's cron sends reminders even when the app is closed.
//     Needs VAPID keys on the server (see server/.env.sample).
//  2. Local reminders — while HealthVerse is open (or installed and in the
//     background on desktop), the page schedules notifications itself.
//     Works with zero server setup.
import { notificationsApi } from '../api/resources.js'
import { getRegistration, isIOS, isStandalone } from './pwa.js'

const urlBase64ToUint8Array = (base64) => {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

export const SLOT_META = {
  breakfast: { label: 'Breakfast', emoji: '🍳', path: '/meals/new' },
  lunch: { label: 'Lunch', emoji: '🍛', path: '/meals/new' },
  dinner: { label: 'Dinner', emoji: '🍽️', path: '/meals/new' },
  checkin: { label: 'Daily check-in', emoji: '💬', path: '/checkins' },
  water: { label: 'Water break', emoji: '💧', path: '/checkins' },
  weekly: { label: 'Weekly review', emoji: '📈', path: '/progress' },
}

const MESSAGES = {
  breakfast: ['Breakfast time 🍳', 'Snap or type what you ate — it takes 10 seconds.'],
  lunch: ['Lunch time 🍛', 'Log your lunch and see how it scores.'],
  dinner: ['Dinner time 🍽️', 'Log dinner to close out your day.'],
  checkin: ['Quick check-in 💬', 'Two questions so your coach can help you better.'],
  water: ['Water break 💧', 'Had a glass recently? Aim for 6–8 a day.'],
  weekly: ['Your week in review 📈', 'See how your health score moved this week.'],
}

export function notificationSupport() {
  const hasApi = 'Notification' in window
  const hasSW = 'serviceWorker' in navigator
  const hasPush = hasSW && 'PushManager' in window
  // iPhone/iPad only allow notifications for apps added to the Home Screen.
  const needsInstall = isIOS() && !isStandalone()
  return {
    supported: hasApi && !needsInstall,
    push: hasPush && !needsInstall,
    needsInstall,
    permission: hasApi ? Notification.permission : 'unsupported',
  }
}

export async function requestPermission() {
  if (!('Notification' in window)) throw new Error('This browser does not support notifications.')
  if (Notification.permission === 'granted') return 'granted'
  const p = await Notification.requestPermission()
  if (p !== 'granted')
    throw new Error(
      'Notifications are blocked. Allow them in your browser’s site settings.',
    )
  return p
}

/** Show a notification now (through the service worker when possible). */
export async function showLocalNotification({ title, body, url = '/', tag }) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false
  const reg = await getRegistration()
  if (reg?.showNotification) {
    await reg.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-mono-96.png',
      tag: tag || 'healthverse',
      data: { url },
    })
    return true
  }
  const n = new Notification(title, { body, icon: '/icons/icon-192.png', tag })
  n.onclick = () => {
    window.focus()
    window.location.assign(url)
  }
  return true
}

/** Subscribe this browser to Web Push (returns false if the server has no keys). */
export async function subscribePush() {
  const support = notificationSupport()
  if (!support.push) return false
  let key
  try {
    key = (await notificationsApi.publicKey()).key
  } catch (e) {
    if (e?.status === 503) return false // push not configured on the server
    throw e
  }
  const reg = await getRegistration()
  if (!reg) return false
  const existing = await reg.pushManager.getSubscription()
  const sub =
    existing ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    }))
  await notificationsApi.subscribe(sub.toJSON())
  return true
}

export async function unsubscribePush() {
  const reg = await getRegistration()
  const sub = reg ? await reg.pushManager.getSubscription() : null
  if (!sub) return
  try {
    await notificationsApi.unsubscribe(sub.endpoint)
  } finally {
    await sub.unsubscribe()
  }
}

/* ── Local reminder scheduler ───────────────────────────────────────── */
const SENT_KEY = 'hv_local_reminders_sent'
let timer = null

function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

function readSent() {
  try {
    const raw = JSON.parse(localStorage.getItem(SENT_KEY) || '{}')
    return raw.day === todayKey() ? raw : { day: todayKey(), keys: [] }
  } catch {
    return { day: todayKey(), keys: [] }
  }
}

function markSent(key) {
  const s = readSent()
  s.keys.push(key)
  try {
    localStorage.setItem(SENT_KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}

/**
 * Checks every minute whether a reminder slot just passed (within 10 min) and
 * shows it once per day. `shouldSkip(slot)` lets the app skip e.g. lunch when
 * lunch is already logged. Returns a stop function.
 */
export function startLocalReminders(settings, shouldSkip) {
  stopLocalReminders()
  if (!settings?.enabled || !('Notification' in window)) return stopLocalReminders
  const tick = async () => {
    if (Notification.permission !== 'granted') return
    const now = new Date()
    const mins = now.getHours() * 60 + now.getMinutes()
    const sent = readSent()
    for (const slot of settings.slots || []) {
      if (!slot.enabled) continue
      const [h, m] = String(slot.time).split(':').map(Number)
      const start = h * 60 + m
      const key = `${slot.kind}@${slot.time}`
      if (mins - start < 0 || mins - start >= 10 || sent.keys.includes(key)) continue
      markSent(key)
      if (await shouldSkip?.(slot)) continue
      const [title, body] = MESSAGES[slot.kind] || MESSAGES.checkin
      showLocalNotification({
        title,
        body,
        url: SLOT_META[slot.kind]?.path || '/',
        tag: `healthverse-${slot.kind}`,
      })
    }
  }
  tick()
  timer = setInterval(tick, 60_000)
  return stopLocalReminders
}

export function stopLocalReminders() {
  if (timer) clearInterval(timer)
  timer = null
}
