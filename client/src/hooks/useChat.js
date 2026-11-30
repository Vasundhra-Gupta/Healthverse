import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { chatApi } from '../api/resources.js'

export function useChatHistory() {
  return useQuery({ queryKey: ['chat', 'history'], queryFn: chatApi.history })
}
export function useSendChat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (message) => chatApi.send(message),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['chat', 'history'] }),
  })
}
export function useClearChat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: chatApi.clear,
    onSuccess: () => qc.setQueryData(['chat', 'history'], []),
  })
}
