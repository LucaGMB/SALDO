import { useAuthStore } from '@/store/authStore'
import { parseLocalDate } from '@/lib/utils'

export function mainCurrency(): string {
  return useAuthStore.getState().user?.preferredCurrency ?? 'ARS'
}

export function currencySymbol(currency = mainCurrency()): string {
  return currency === 'ARS' ? '$' : currency === 'USD' ? 'US$' : `${currency} `
}

export function money(amount: number, currency = mainCurrency()): string {
  const locale = useAuthStore.getState().user?.numberFormat === 'DOT_DECIMAL' ? 'en-US' : 'es-AR'
  const digits = Math.abs(amount).toLocaleString(locale, {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })
  return (amount < 0 ? '−' : '') + currencySymbol(currency) + digits
}

/** Accepts 1.500, 1500,50 and 1500.50: only one or two final digits after a separator are cents. */
export function parseAmount(text: string): number {
  const clean = text.replace(/[^\d.,]/g, '')
  const cents = /[.,](\d{1,2})$/.exec(clean)
  const whole = (cents ? clean.slice(0, cents.index) : clean).replace(/[.,]/g, '')
  return Number(`${whole || '0'}.${cents?.[1] ?? '0'}`)
}

/** The way parseAmount reads it back, to fill a field. */
export function amountText(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2).replace('.', ',')
}

export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function today(): string {
  return isoDate(new Date())
}

export function dayName(iso: string): string {
  const date = parseLocalDate(iso)
  const now = new Date()
  // Next January needs no year in December.
  const obvious = date.getFullYear() === now.getFullYear() || (date > now && date.getTime() - now.getTime() < 180 * 86_400_000)
  return date.toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    year: obvious ? undefined : 'numeric',
  })
}

export function whenName(iso: string): string {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (iso === today()) return 'Hoy'
  if (iso === isoDate(yesterday)) return 'Ayer'
  return dayName(iso)
}

export function monthName(date: Date): string {
  const name = date.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
  return name[0].toUpperCase() + name.slice(1)
}

export function joinNames(names: string[]): string {
  return new Intl.ListFormat('es-AR').format(names)
}

export function errorMessage(error: unknown): string {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || 'No se pudo conectar con Saldo. Revisá la conexión y probá de nuevo.'
}
