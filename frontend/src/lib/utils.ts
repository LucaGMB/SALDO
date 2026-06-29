import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Parses a date-only string (YYYY-MM-DD) as local midnight to avoid
// timezone shifts. new Date("2026-07-12") is UTC midnight which in
// UTC-3 is 21:00 the previous day.
export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(year, month - 1, day)
}
