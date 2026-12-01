import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { chatApi } from '../api/resources.js'

export function useChatHistory() {
  return useQuery({ queryKey: ['chat', 'history'], queryFn: chatApi.history })
}

// The Coach page keeps optimistic bubbles locally and refetches the history
// itself once a reply lands (this hook no longer double-adds messages).
export function useSendChat() {
  return useMutation({ mutationFn: (message) => chatApi.send(message) })
}

export function useClearChat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: chatApi.clear,
    onSuccess: () => qc.setQueryData(['chat', 'history'], []),
  })
}
