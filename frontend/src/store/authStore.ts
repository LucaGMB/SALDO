import { create } from 'zustand'
import type { UserDto } from '../types/api'
import { TOKEN_KEY } from '../lib/axios'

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
  token: localStorage.getItem(TOKEN_KEY),
  isAuthenticated: !!localStorage.getItem(TOKEN_KEY),
  setAuth: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token)
    set({ user, token, isAuthenticated: true })
  },
  clearAuth: () => {
    localStorage.removeItem(TOKEN_KEY)
    set({ user: null, token: null, isAuthenticated: false })
  },
  setUser: (user) => set({ user }),
}))
