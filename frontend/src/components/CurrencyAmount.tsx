import { useAuthStore } from '@/store/authStore'
import { useTranslation } from 'react-i18next'

interface CurrencyAmountProps {
  amount: number
  currency: string
  className?: string
}

export function CurrencyAmount({ amount, currency, className }: CurrencyAmountProps) {
  const { user } = useAuthStore()
  const { i18n } = useTranslation()

  let locale: string
  if (user?.numberFormat === 'DOT_DECIMAL') {
    locale = 'en-US'
  } else if (user?.numberFormat === 'COMMA_DECIMAL') {
    locale = 'es-AR'
  } else {
    locale = i18n.language === 'en' ? 'en-US' : 'es-AR'
  }

  let formatted: string
  try {
    formatted = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    formatted = `${currency} ${amount.toFixed(2)}`
  }
  return <span className={className}>{formatted}</span>
}
