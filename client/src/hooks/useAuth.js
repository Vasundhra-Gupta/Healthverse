import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi } from '../api/resources.js'
import { setToken, getToken } from '../api/client.js'

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: authApi.profile,
    enabled: !!getToken(),
    staleTime: 60_000,
  })
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ email, password }) => authApi.login(email, password),
    onSuccess: (data) => {
      setToken(data.token)
      qc.invalidateQueries()
    },
  })
}

export function useRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ name, email, password }) =>
      authApi.register(name, email, password),
    onSuccess: (data) => {
      setToken(data.token)
      qc.invalidateQueries()
    },
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch) => authApi.updateProfile(patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  })
}

export function logout() {
  setToken(null)
  location.assign('/login')
}
