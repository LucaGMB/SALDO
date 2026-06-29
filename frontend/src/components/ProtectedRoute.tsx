import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import axios from 'axios'
import { useAuthStore } from '@/store/authStore'
import { getMe } from '@/api/users'
import { setAccessToken } from '@/lib/axios'

export function ProtectedRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)
  const setAuth = useAuthStore((s) => s.setAuth)
  const token = useAuthStore((s) => s.token)

  const [isChecking, setIsChecking] = useState(!isAuthenticated)

  useEffect(() => {
    if (useAuthStore.getState().isAuthenticated) {
      setIsChecking(false)
      return
    }

    axios
      .post<{ accessToken: string }>('/api/v1/auth/refresh', null, { withCredentials: true })
      .then(async ({ data }) => {
        const newToken = data.accessToken
        setAccessToken(newToken)
        const me = await getMe()
        useAuthStore.getState().setAuth(newToken, me)
      })
      .catch(() => {
        // no valid refresh token — stay unauthenticated
      })
      .finally(() => {
        setIsChecking(false)
      })
  }, [])

  useEffect(() => {
    if (isAuthenticated && !user && token) {
      getMe()
        .then((u) => setAuth(token, u))
        .catch(() => {
          useAuthStore.getState().clearAuth()
        })
    }
  }, [isAuthenticated, user, token, setAuth])

  if (isChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  return <Outlet />
}
