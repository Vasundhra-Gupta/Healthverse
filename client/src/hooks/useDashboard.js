import { useQuery } from '@tanstack/react-query'
import { coachApi } from '../api/resources.js'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: coachApi.dashboard,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  })
}
