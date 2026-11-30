import { useQuery } from '@tanstack/react-query'
import { loopApi } from '../api/resources.js'

export function useImpact() {
  return useQuery({
    queryKey: ['impact'],
    queryFn: () => loopApi.impact(true),
    staleTime: 60_000,
  })
}
