import { useCallback, useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notificationsApi } from '../api/resources.js'

const READ_KEY = 'hv_read_notifications'

function readKeys() {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]'))
  } catch {
    return new Set()
  }
}

/** Today's nudges as an inbox, with read/unread kept in localStorage. */
export function useInbox() {
  const query = useQuery({
    queryKey: ['notifications', 'inbox'],
    queryFn: notificationsApi.inbox,
    refetchInterval: 10 * 60_000,
  })
  const [read, setRead] = useState(readKeys)

  useEffect(() => {
    const onStorage = (e) => e.key === READ_KEY && setRead(readKeys())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const items = (query.data || []).map((n) => ({ ...n, read: read.has(n.key) }))
  const unread = items.filter((n) => !n.read).length

  const markAllRead = useCallback(() => {
    const keys = new Set([...readKeys(), ...(query.data || []).map((n) => n.key)])
    // keep the stored list small
    const trimmed = [...keys].slice(-60)
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(trimmed))
    } catch {
      /* ignore */
    }
    setRead(new Set(trimmed))
  }, [query.data])

  return { ...query, items, unread, markAllRead }
}

export function useReminderSettings() {
  return useQuery({
    queryKey: ['notifications', 'settings'],
    queryFn: notificationsApi.settings,
    staleTime: 5 * 60_000,
  })
}

export function useSaveReminderSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body) => notificationsApi.saveSettings(body),
    onSuccess: (data) => qc.setQueryData(['notifications', 'settings'], data),
  })
}
