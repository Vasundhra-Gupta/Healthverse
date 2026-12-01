import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { checkinsApi } from '../api/resources.js'

export function useTodayCheckins() {
  return useQuery({
    queryKey: ['checkins', 'today'],
    queryFn: checkinsApi.today,
  })
}

export function useCheckinLog(days = 14) {
  return useQuery({
    queryKey: ['checkins', 'log', days],
    queryFn: () => checkinsApi.log(days),
  })
}

export function useAnswerCheckin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, answer }) => checkinsApi.answer(id, answer),
    onMutate: async ({ id }) => {
      // Optimistic: remove from pending
      await qc.cancelQueries({ queryKey: ['checkins', 'today'] })
      const prev = qc.getQueryData(['checkins', 'today'])
      if (prev) {
        qc.setQueryData(['checkins', 'today'], {
          ...prev,
          pending: prev.pending.filter((c) => c.id !== id),
        })
      }
      return { prev }
    },
    onError: (_e, _v, ctx) =>
      ctx?.prev && qc.setQueryData(['checkins', 'today'], ctx.prev),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['checkins'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['progress'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useSkipCheckin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => checkinsApi.skip(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['checkins'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}
