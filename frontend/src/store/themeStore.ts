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

let mqListener: MediaQueryList | null = null
let mqHandler: ((e: MediaQueryListEvent) => void) | null = null

interface ThemeState {
  stored: Theme | null
  theme: Theme
  setTheme: (theme: Theme) => void
  resetTheme: () => void
  initialize: () => void
  destroy: () => void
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
        mqHandler = () => {
          const current = useThemeStore.getState()
          if (current.stored === null) {
            const sys = getSystemTheme()
            applyTheme(sys)
            set({ theme: sys })
          }
        }
        mqListener = window.matchMedia('(prefers-color-scheme: dark)')
        mqListener.addEventListener('change', mqHandler)
      },
      destroy: () => {
        if (mqListener && mqHandler) {
          mqListener.removeEventListener('change', mqHandler)
          mqListener = null
          mqHandler = null
        }
      },
    }),
    {
      name: 'saldo-theme',
      partialize: (state) => ({ stored: state.stored }),
    }
  )
)
