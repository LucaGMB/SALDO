import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { updateMe } from '@/api/users'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

const OPTIONS = [
  { value: 'DOT_DECIMAL', example: '1,234.56' },
  { value: 'COMMA_DECIMAL', example: '1.234,56' },
] as const

export default function NumberFormatPage() {
  const { t } = useTranslation()
  const { user, setUser } = useAuthStore()
  const [selected, setSelected] = useState<string>(user?.numberFormat ?? 'DOT_DECIMAL')

  const { mutate, isPending, isSuccess } = useMutation({
    mutationFn: () => updateMe({ numberFormat: selected }),
    onSuccess: (updatedUser) => {
      setUser(updatedUser)
    },
  })

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-foreground">{t('settings.numberFormat')}</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('settings.numberFormat')}</CardTitle>
          <CardDescription>{t('settings.numberFormatDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            {OPTIONS.map(({ value, example }) => (
              <label
                key={value}
                className={`flex items-center gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                  selected === value ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'
                }`}
              >
                <input
                  type="radio"
                  name="numberFormat"
                  value={value}
                  checked={selected === value}
                  onChange={() => setSelected(value)}
                  className="accent-primary"
                />
                <div>
                  <p className="font-medium text-sm text-foreground">{example}</p>
                  <p className="text-xs text-muted-foreground">
                    {value === 'DOT_DECIMAL' ? t('settings.numberFormatDot') : t('settings.numberFormatComma')}
                  </p>
                </div>
              </label>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={() => mutate()} disabled={isPending}>
              {isPending ? t('common.saving') : t('common.save')}
            </Button>
            {isSuccess && (
              <span className="text-sm text-green-600">{t('settings.saveSuccess')}</span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
