import { useTranslation } from 'react-i18next'
import type { DebtStatus } from '@/types/api'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface DebtStatusBadgeProps {
  status: DebtStatus
  className?: string
}

const STATUS_COLORS: Record<DebtStatus, string> = {
  CREADA: 'border-gray-300 bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  BORRADOR: 'border-gray-300 bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  PENDIENTE: 'border-orange-300 bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  PENDIENTE_CONFIRMACION: 'border-orange-300 bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  ACTIVA: 'border-green-300 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  PARCIALMENTE_PAGADA: 'border-yellow-300 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  PAGADA: 'border-blue-300 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  VENCIDA: 'border-red-300 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  ARCHIVADA: 'border-gray-300 bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
}

export function DebtStatusBadge({ status, className }: DebtStatusBadgeProps) {
  const { t } = useTranslation()
  return (
    <Badge variant="outline" className={cn(STATUS_COLORS[status], className)}>
      {t(`debts.statusLabels.${status}`)}
    </Badge>
  )
}
