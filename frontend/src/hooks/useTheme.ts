import { useThemeStore } from '@/store/themeStore'
import type { Theme, ResolvedTheme } from '@/store/themeStore'

export function useTheme(): {
  theme: Theme
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
} {
  const theme = useThemeStore((s) => s.theme)
  const resolvedTheme = useThemeStore((s) => s.resolvedTheme)
  const setTheme = useThemeStore((s) => s.setTheme)

  return { theme, resolvedTheme, setTheme }
}
