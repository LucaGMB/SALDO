import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { getMe } from '@/api/users'

export function ProtectedRoute() {
  const { isAuthenticated, user, setAuth, clearAuth, token } = useAuthStore()

  useEffect(() => {
    if (isAuthenticated && !user && token) {
      getMe()
        .then((u) => setAuth(token, u))
        .catch(() => clearAuth())
    }
  }, [isAuthenticated, user, token, setAuth, clearAuth])

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
