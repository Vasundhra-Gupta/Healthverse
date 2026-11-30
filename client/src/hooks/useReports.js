import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { documentsApi } from '../api/resources.js'

export function useDocuments() {
  return useQuery({ queryKey: ['documents'], queryFn: documentsApi.list })
}
export function useDocument(id) {
  return useQuery({
    queryKey: ['document', id],
    queryFn: () => documentsApi.get(id),
    enabled: !!id,
  })
}
export function useUploadDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ file, report_date }) =>
      documentsApi.upload(file, report_date),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documents'] })
      qc.invalidateQueries({ queryKey: ['impact'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
export function useDeleteDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => documentsApi.del(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
  })
}
