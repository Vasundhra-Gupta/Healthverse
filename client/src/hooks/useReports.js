import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { documentsApi } from '../api/resources.js'

export function useDocuments() {
  return useQuery({ queryKey: ['documents'], queryFn: documentsApi.list })
}
export function useDocument(id) {
  return useQuery({
    queryKey: ['document', String(id)],
    queryFn: () => documentsApi.get(id),
    enabled: !!id,
  })
}

function useInvalidateAfterReport() {
  const qc = useQueryClient()
  return () => {
    for (const key of ['documents', 'impact', 'dashboard', 'progress'])
      qc.invalidateQueries({ queryKey: [key] })
  }
}

export function useUploadDocument() {
  const invalidate = useInvalidateAfterReport()
  return useMutation({
    mutationFn: ({ file, report_date }) =>
      documentsApi.upload(file, report_date),
    onSuccess: invalidate,
  })
}
export function useDeleteDocument() {
  const qc = useQueryClient()
  const invalidate = useInvalidateAfterReport()
  return useMutation({
    mutationFn: (id) => documentsApi.del(id),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: ['document', String(id)] })
      invalidate()
    },
  })
}
