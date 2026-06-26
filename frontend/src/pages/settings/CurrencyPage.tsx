import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { updateMe } from '@/api/users'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

export default function CurrencyPage() {
  const { t } = useTranslation()
  const { user, setUser } = useAuthStore()
  const [selected, setSelected] = useState<string>(user?.preferredCurrency ?? 'ARS')

  const { mutate, isPending, isSuccess } = useMutation({
    mutationFn: () => updateMe({ preferredCurrency: selected }),
    onSuccess: (updatedUser) => {
      setUser(updatedUser)
    },
  })

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-foreground">{t('settings.currencyTitle')}</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('settings.currency')}</CardTitle>
          <CardDescription>{t('settings.currencyDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
