import { useQuery } from '@tanstack/react-query'
import { progressApi } from '../api/resources.js'

export function useProgressSummary() {
  return useQuery({ queryKey: ['progress', 'summary'], queryFn: progressApi.summary })
}
export function useProgressHistory(weeks = 8) {
  return useQuery({ queryKey: ['progress', 'history', weeks], queryFn: () => progressApi.history(weeks) })
}
export function useProgressCalendar(days = 60) {
  return useQuery({ queryKey: ['progress', 'calendar', days], queryFn: () => progressApi.calendar(days) })
}