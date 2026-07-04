import { CurrencyAmount } from '@/components/CurrencyAmount'

interface DualCurrencyAmountProps {
  /** Amount expressed in the debt's original currency. */
  amount: number
  originalCurrency: string
  settlementCurrency?: string | null
  /** Settlement units per one original unit (manual or estimated exchange rate). */
  exchangeRate?: number | null
  className?: string
  align?: 'end' | 'start'
}

/**
 * Shows an amount in the debt's original currency and, when the debt is settled
 * in a different currency, the equivalent amount in the settlement currency
 * (the currency the transfer is actually made in).
 */
export function DualCurrencyAmount({
  amount,
  originalCurrency,
  settlementCurrency,
  exchangeRate,
  className,
  align = 'end',
}: DualCurrencyAmountProps) {
  const showSettlement =
    !!settlementCurrency &&
    settlementCurrency !== originalCurrency &&
    exchangeRate != null &&
    !Number.isNaN(exchangeRate) &&
    exchangeRate > 0

  if (!showSettlement) {
    return <CurrencyAmount amount={amount} currency={originalCurrency} className={className} />
  }

  return (
    <span className={`inline-flex flex-col ${align === 'end' ? 'items-end' : 'items-start'}`}>
      <CurrencyAmount amount={amount} currency={originalCurrency} className={className} />
      <span className="text-xs font-normal text-muted-foreground">
        ≈ <CurrencyAmount amount={amount * exchangeRate} currency={settlementCurrency!} />
      </span>
    </span>
  )
}
