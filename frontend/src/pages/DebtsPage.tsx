import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, CreditCard } from 'lucide-react'
import { listDebts } from '@/api/debts'
import type { DebtStatus } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { DebtStatusBadge } from '@/components/DebtStatusBadge'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import { ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { CreateDebtDialog } from '@/pages/debts/CreateDebtDialog'
import { format } from 'date-fns'

type StatusFilter = 'ALL' | DebtStatus

const STATUS_FILTERS: StatusFilter[] = [
  'ALL',
  'ACTIVA',
  'VENCIDA',
  'PAGADA',
  'BORRADOR',
  'ARCHIVADA',
]

export default function DebtsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [showArchived, setShowArchived] = useState(false)
  const [sortValue, setSortValue] = useState('updatedAt,desc')
  const [page, setPage] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['debts', 'list', statusFilter, showArchived, sortValue, page],
    queryFn: () => {
      const [sortBy, sortDir] = sortValue.split(',')
      return listDebts({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        showArchived: showArchived || undefined,
        sortBy,
        sortDir,
        page,
        size: 20,
      })
    },
  })

  const debts = data?.content ?? []
  const filtered = search
    ? debts.filter((d) =>
        d.description.toLowerCase().includes(search.toLowerCase())
      )
    : debts

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">{t('debts.title')}</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('debts.newDebt')}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder={t('common.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Select
          value={statusFilter}
          onValueChange={(v) => {
            setStatusFilter(v as StatusFilter)
            setPage(0)
          }}
        >
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((s) => (
              <SelectItem key={s} value={s}>
                {s === 'ALL'
                  ? t('debts.filters.all')
                  : t(`debts.statusLabels.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={sortValue}
          onValueChange={(v) => {
            setSortValue(v)
            setPage(0)
          }}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="updatedAt,desc">{t('common.date')}</SelectItem>
            <SelectItem value="originalAmount,desc">{t('common.amount')}</SelectItem>
            <SelectItem value="dueDate,asc">{t('debts.dueDate')}</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant={showArchived ? 'default' : 'outline'}
          onClick={() => {
            setShowArchived(!showArchived)
            setPage(0)
          }}
        >
          {t('debts.archived')}
        </Button>
      </div>

      {/* List */}
      {isLoading ? (
        <ListSkeleton rows={8} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title={t('debts.noDebts')}
          action={{ label: t('debts.newDebt'), onClick: () => setCreateOpen(true) }}
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((debt) => (
            <Card
              key={debt.id}
              className="cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => navigate(`/app/debts/${debt.id}`)}
            >
              <CardContent className="flex items-center gap-4 py-3 px-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground truncate">{debt.description}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <DebtStatusBadge status={debt.status} />
                    {debt.dueDate && (
                      <span className="text-xs text-muted-foreground">
                        {t('debts.dueDate')}: {format(new Date(debt.dueDate), 'dd/MM/yyyy')}
                      </span>
                    )}
                  </div>
                </div>
                <CurrencyAmount
                  amount={debt.originalAmount}
                  currency={debt.originalCurrency}
                  className="font-semibold text-foreground shrink-0"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {(data?.totalPages ?? 0) > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            {t('common.previous')}
          </Button>
          <span className="text-sm text-muted-foreground">
            {page + 1} {t('common.of')} {data?.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= (data?.totalPages ?? 1)}
            onClick={() => setPage(page + 1)}
          >
            {t('common.next')}
          </Button>
        </div>
      )}

      <CreateDebtDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  )
}
