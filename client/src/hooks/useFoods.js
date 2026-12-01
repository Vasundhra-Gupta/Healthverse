import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { foodsApi } from '../api/resources.js'

export function useFoodSearch(q, category) {
  return useQuery({
    queryKey: ['foods', 'search', q.trim().toLowerCase(), category || ''],
    queryFn: () => foodsApi.search(q.trim(), category),
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useFoodCategories() {
  return useQuery({
    queryKey: ['foods', 'categories'],
    queryFn: foodsApi.categories,
    staleTime: Infinity,
  })
}
