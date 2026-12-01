import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi } from '../api/resources.js'
import { setToken, getToken, clearImageCache } from '../api/client.js'
import { stopLocalReminders } from '../lib/notifications.js'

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
    mutationFn: ({ email, password }) => authApi.login(email.trim(), password),
    onSuccess: (data) => {
      qc.clear()
      setToken(data.token)
    },
  })
}

export function useRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ name, email, password }) =>
      authApi.register(name.trim(), email.trim(), password),
    onSuccess: (data) => {
      qc.clear()
      setToken(data.token)
    },
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch) => authApi.updateProfile(patch),
    onSuccess: (profile) => {
      qc.setQueryData(['profile'], profile)
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function logout() {
  setToken(null)
  clearImageCache()
  stopLocalReminders()
  try {
    localStorage.removeItem('hv_badges')
    localStorage.removeItem('hv_profile_cache')
  } catch {
    /* ignore */
  }
  location.assign('/login')
}
