import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useReminderSettings } from '../hooks/useNotifications.js'
import { mealsApi } from '../api/resources.js'
import { getRegistration } from '../lib/pwa.js'
import {
  startLocalReminders,
  stopLocalReminders,
} from '../lib/notifications.js'

const MEAL_KINDS = new Set(['breakfast', 'lunch', 'dinner'])

/**
 * Runs local reminders while the app is open. If this browser is subscribed to
 * server Web Push, the server sends them instead (no duplicates).
 * Renders nothing.
 */
export default function ReminderManager() {
  const { data: settings } = useReminderSettings()
  const qc = useQueryClient()

  useEffect(() => {
    let cancelled = false
    async function run() {
      stopLocalReminders()
      if (!settings?.enabled) return
      if (settings.push_configured) {
        const reg = await getRegistration()
        const sub = await reg?.pushManager?.getSubscription?.()
        if (sub) return // the server will push
      }
      if (cancelled) return
      startLocalReminders(settings, async (slot) => {
        if (!MEAL_KINDS.has(slot.kind)) return false
        try {
          const today = await qc.fetchQuery({
            queryKey: ['meals', 'today'],
            queryFn: mealsApi.today,
            staleTime: 60_000,
          })
          return (today?.meals || []).some((m) => m.meal_type === slot.kind)
        } catch {
          return false
        }
      })
    }
    run()
    return () => {
      cancelled = true
      stopLocalReminders()
    }
  }, [settings, qc])

  return null
}
