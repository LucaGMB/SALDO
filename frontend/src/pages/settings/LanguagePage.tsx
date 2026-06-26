import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const LANGUAGES = [
  { code: 'es', labelKey: 'settings.spanish' },
  { code: 'en', labelKey: 'settings.english' },
] as const

export default function LanguagePage() {
  const { t, i18n } = useTranslation()

  function changeLanguage(code: string) {
    void i18n.changeLanguage(code)
  }

  const current = i18n.language.startsWith('es') ? 'es' : 'en'

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-foreground">{t('settings.languageTitle')}</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('settings.selectLanguage')}</CardTitle>
          <CardDescription>{t('settings.languageTitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2 sm:flex-row">
            {LANGUAGES.map(({ code, labelKey }) => (
              <Button
                key={code}
                variant={current === code ? 'default' : 'outline'}
                className={cn('flex-1', current === code && 'ring-2 ring-primary ring-offset-2')}
                onClick={() => changeLanguage(code)}
              >
                {t(labelKey)}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
