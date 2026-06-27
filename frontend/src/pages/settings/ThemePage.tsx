import { useTranslation } from 'react-i18next'
import { Sun, Moon } from 'lucide-react'
import { useThemeStore } from '@/store/themeStore'
import type { Theme } from '@/store/themeStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const THEME_OPTIONS: { value: Theme; labelKey: string; icon: typeof Sun }[] = [
  { value: 'light', labelKey: 'settings.themeLight', icon: Sun },
  { value: 'dark', labelKey: 'settings.themeDark', icon: Moon },
]

export default function ThemePage() {
  const { t } = useTranslation()
  const { theme, setTheme, resetTheme, stored } = useThemeStore()

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-foreground">{t('settings.themeTitle')}</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('settings.themeTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            {THEME_OPTIONS.map(({ value, labelKey, icon: Icon }) => (
              <Button
                key={value}
                variant={theme === value ? 'default' : 'outline'}
                className={cn(
                  'flex-1 flex items-center justify-center gap-2',
                  theme === value && 'ring-2 ring-primary ring-offset-2'
                )}
                onClick={() => setTheme(value)}
              >
                <Icon className="h-4 w-4" />
                {t(labelKey)}
              </Button>
            ))}
          </div>
          {stored !== null && (
            <Button variant="link" size="sm" onClick={resetTheme} className="text-xs text-muted-foreground">
              Seguir preferencia del dispositivo
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
