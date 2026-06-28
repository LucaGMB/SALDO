import { create } from 'zustand'
import type { UserDto } from '../types/api'
import { setAccessToken, getAccessToken } from '../lib/axios'

interface AuthState {
  user: UserDto | null
  token: string | null
  isAuthenticated: boolean
  setAuth: (token: string, user: UserDto) => void
  clearAuth: () => void
  setUser: (user: UserDto) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: getAccessToken(),
  isAuthenticated: !!getAccessToken(),
  setAuth: (token, user) => {
    setAccessToken(token)
    set({ user, token, isAuthenticated: true })
  },
  clearAuth: () => {
    setAccessToken(null)
    set({ user: null, token: null, isAuthenticated: false })
  },
  setUser: (user) => set({ user }),
}))
