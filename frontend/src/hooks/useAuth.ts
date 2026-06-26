import { useAuthStore } from '@/store/authStore'

export function useAuth() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)
  const token = useAuthStore((s) => s.token)
  const setAuth = useAuthStore((s) => s.setAuth)
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const setUser = useAuthStore((s) => s.setUser)

  return { isAuthenticated, user, token, setAuth, clearAuth, setUser }
}
