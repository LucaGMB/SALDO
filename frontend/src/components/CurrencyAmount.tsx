interface CurrencyAmountProps {
  amount: number
  currency: string
  className?: string
}

export function CurrencyAmount({ amount, currency, className }: CurrencyAmountProps) {
  let formatted: string
  try {
    formatted = new Intl.NumberFormat(undefined, {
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
