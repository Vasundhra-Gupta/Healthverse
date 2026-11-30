import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { mealsApi } from '../api/resources.js'

export function useMeal(id) {
  return useQuery({
    queryKey: ['meal', id],
    queryFn: () => mealsApi.get(id),
    enabled: !!id,
  })
}

export function useMealsInfinite(date) {
  return useInfiniteQuery({
    queryKey: ['meals', date || 'all'],
    queryFn: ({ pageParam = 0 }) =>
      mealsApi.list({ date, offset: pageParam, limit: 20 }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const items = last?.items || last || []
      return items.length === 20 ? pages.length * 20 : undefined
    },
  })
}

export function useUploadMealPhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (formData) => mealsApi.uploadPhoto(formData),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['meals'] })
      qc.invalidateQueries({ queryKey: ['progress'] })
    },
  })
}

export function useAnalyseMealText() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ description, meal_type }) =>
      mealsApi.analyseText(description, meal_type),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['meals'] })
    },
  })
}

export function useDeleteMeal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => mealsApi.del(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['meals'] })
    },
  })
}
