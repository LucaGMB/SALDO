import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'light' | 'dark'

function getSystemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(theme)
}

function getResolvedTheme(stored: Theme | null): Theme {
  return stored ?? getSystemTheme()
}

interface ThemeState {
  stored: Theme | null
  theme: Theme
  setTheme: (theme: Theme) => void
  resetTheme: () => void
  initialize: () => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      stored: null,
      theme: getSystemTheme(),
      setTheme: (theme: Theme) => {
        applyTheme(theme)
        set({ stored: theme, theme })
      },
      resetTheme: () => {
        const sys = getSystemTheme()
        applyTheme(sys)
        set({ stored: null, theme: sys })
      },
      initialize: () => {
        const { stored } = useThemeStore.getState()
        const resolved = getResolvedTheme(stored)
        applyTheme(resolved)
        set({ theme: resolved })
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
          const current = useThemeStore.getState()
          if (current.stored === null) {
            const sys = getSystemTheme()
            applyTheme(sys)
            set({ theme: sys })
          }
        })
      },
    }),
    {
      name: 'saldo-theme',
      partialize: (state) => ({ stored: state.stored }),
    }
  )
)
