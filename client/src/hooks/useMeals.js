import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { mealsApi } from '../api/resources.js'

const PAGE = 20

export function useMeal(id) {
  return useQuery({
    queryKey: ['meal', String(id)],
    queryFn: () => mealsApi.get(id),
    enabled: !!id,
  })
}

export function useMealsInfinite(date) {
  return useInfiniteQuery({
    queryKey: ['meals', date || 'all'],
    queryFn: ({ pageParam = 0 }) =>
      mealsApi.list({ date, offset: pageParam, limit: PAGE }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      (last?.length || 0) === PAGE ? pages.length * PAGE : undefined,
  })
}

/** Everything that changes when a meal is added or removed. */
function useInvalidateAfterMeal() {
  const qc = useQueryClient()
  return () => {
    for (const key of ['dashboard', 'meals', 'progress', 'checkins', 'notifications'])
      qc.invalidateQueries({ queryKey: [key] })
  }
}

export function useUploadMealPhoto() {
  const invalidate = useInvalidateAfterMeal()
  return useMutation({
    mutationFn: (formData) => mealsApi.uploadPhoto(formData),
    onSuccess: invalidate,
  })
}

export function useAnalyseMealText() {
  const invalidate = useInvalidateAfterMeal()
  return useMutation({
    mutationFn: ({ description, meal_type }) =>
      mealsApi.analyseText(description, meal_type),
    onSuccess: invalidate,
  })
}

export function useLogFoods() {
  const invalidate = useInvalidateAfterMeal()
  return useMutation({
    mutationFn: ({ items, meal_type, note }) =>
      mealsApi.logFoods(items, meal_type, note),
    onSuccess: invalidate,
  })
}

export function useDeleteMeal() {
  const qc = useQueryClient()
  const invalidate = useInvalidateAfterMeal()
  return useMutation({
    mutationFn: (id) => mealsApi.del(id),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: ['meal', String(id)] })
      invalidate()
    },
  })
}
