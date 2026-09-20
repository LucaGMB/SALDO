import { useState, useMemo, useEffect, useRef } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, CreditCard, Repeat, ChevronDown, ChevronRight, ChevronsUpDown, Split, ArrowLeftRight } from 'lucide-react'
import { listDebts, listInstallments } from '@/api/debts'
import { updateMe } from '@/api/users'
import { useAuthStore } from '@/store/authStore'
import type { DebtStatus, DebtSummaryDto } from '@/types/api'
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
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { DebtStatusBadge } from '@/components/DebtStatusBadge'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import { ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { CreateDebtDialog } from '@/pages/debts/CreateDebtDialog'
import { SplitExpenseDialog } from '@/pages/debts/SplitExpenseDialog'
import { CompensateDebtsDialog } from '@/pages/debts/CompensateDebtsDialog'
import { format } from 'date-fns'
import { parseLocalDate } from '@/lib/utils'

type StatusFilter = 'ALL' | DebtStatus

const STATUS_FILTERS: StatusFilter[] = [
  'ALL',
  'ACTIVA',
  'VENCIDA',
  'PAGADA',
  'ARCHIVADA',
]

function InstallmentRows({ parentDebt }: { parentDebt: DebtSummaryDto }) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const { data: installments, isLoading } = useQuery({
    queryKey: ['debts', parentDebt.id, 'installments'],
    queryFn: () => listInstallments(parentDebt.id),
  })

  if (isLoading) {
    return <div className="pl-6 py-2 text-xs text-muted-foreground">{t('common.loading')}</div>
  }

  return (
    <div className="pl-4 border-l-2 border-muted ml-4 space-y-1 py-1">
      {(installments ?? []).map((inst) => (
        <div
          key={inst.id}
          className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted/60 cursor-pointer transition-colors"
          role="button"
          tabIndex={0}
          onClick={() => navigate(`/app/debts/${inst.id}`)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              navigate(`/app/debts/${inst.id}`)
            }
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-foreground">
                {t('debts.installmentN', { n: inst.number })}
              </span>
              <DebtStatusBadge status={inst.status} />
              {inst.dueDate && (
                <span className="text-xs text-muted-foreground">
                  {t('debts.dueDate')}: {format(parseLocalDate(inst.dueDate), 'dd/MM/yyyy')}
                </span>
              )}
              {inst.amountPaid > 0 && (
                <span className="text-xs text-green-600">
                  {t('debts.paidAmount')}: <CurrencyAmount amount={inst.amountPaid} currency={inst.currency} />
                </span>
              )}
            </div>
          </div>
          <CurrencyAmount
            amount={inst.amount}
            currency={inst.currency}
            className="text-sm font-semibold shrink-0"
          />
        </div>
      ))}
    </div>
  )
}

export default function DebtsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, setUser } = useAuthStore()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [sortValue, setSortValue] = useState('updatedAt,desc')
  const [page, setPage] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false)
  const [compensateOpen, setCompensateOpen] = useState(false)
  const [expandedParents, setExpandedParents] = useState<Set<string>>(new Set())

  const { data, isLoading, isError } = useQuery({
    queryKey: ['debts', 'list', statusFilter, sortValue, page],
    queryFn: () => {
      const [sortBy, sortDir] = sortValue.split(',')
      return listDebts({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        sortBy,
        sortDir,
        page,
        size: 20,
      })
    },
    refetchInterval: 1000 * 30,
  })

  const debts = useMemo(() => data?.content ?? [], [data])
  const allParentIds = useMemo(
    () => debts.filter((d) => (d.installmentCount ?? 0) > 0).map((d) => d.id),
    [debts]
  )
  const allExpanded = allParentIds.length > 0 && expandedParents.size === allParentIds.length

  const didApplyExpandedDefault = useRef(false)
  useEffect(() => {
    if (didApplyExpandedDefault.current) return
    if (user?.installmentsExpandedDefault && allParentIds.length > 0) {
      setExpandedParents(new Set(allParentIds))
      didApplyExpandedDefault.current = true
    }
  }, [user?.installmentsExpandedDefault, allParentIds])

  const { mutate: savePreference } = useMutation({
    mutationFn: (expanded: boolean) => updateMe({ installmentsExpandedDefault: expanded }),
    onSuccess: (userData) => {
      setUser(userData)
    },
  })

  function toggleAllParents() {
    if (allExpanded) {
      setExpandedParents(new Set())
      savePreference(false)
    } else {
      setExpandedParents(new Set(allParentIds))
      savePreference(true)
    }
  }

  const filtered = useMemo(() => {
    return search
      ? debts.filter((d) =>
          d.description.toLowerCase().includes(search.toLowerCase())
        )
      : debts
  }, [debts, search])

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground">{t('debts.title')}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setCompensateOpen(true)}>
            <ArrowLeftRight className="h-4 w-4 mr-1.5" />
            {t('debts.compensate.button', 'Compensar')}
          </Button>
          <Button variant="outline" onClick={() => setSplitOpen(true)}>
            <Split className="h-4 w-4 mr-1.5" />
            {t('debts.split.button', 'Dividir Gasto')}
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" />
            {t('debts.newDebt')}
          </Button>
        </div>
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

        {allParentIds.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={toggleAllParents}
            className="w-full sm:w-auto"
          >
            <ChevronsUpDown className="h-4 w-4 mr-1" />
            {allExpanded ? t('contacts.collapseAll') : t('contacts.expandAll')}
          </Button>
        )}

      </div>

      {/* List */}
      {isLoading ? (
        <ListSkeleton rows={8} />
      ) : isError ? (
        <EmptyState
          icon={CreditCard}
          title={t('errors.loadError')}
          action={{ label: t('errors.retry'), onClick: () => window.location.reload() }}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title={t('debts.noDebts')}
          action={{ label: t('debts.newDebt'), onClick: () => setCreateOpen(true) }}
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((debt) => {
            const isCreditor = debt.creditorUserId === user?.id
            const isDebtor = debt.debtorUserId === user?.id
            const isInstallment = debt.parentDebtId !== null
            const isRecurring = !isInstallment && debt.recurringEnabled
            const isInstallmentParent = (debt.installmentCount ?? 0) > 0 && !debt.cardId
            const isExpanded = expandedParents.has(debt.id)

            return (
              <div key={debt.id}>
              <Card
                className="cursor-pointer hover:bg-muted/50 transition-colors"
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/app/debts/${debt.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    navigate(`/app/debts/${debt.id}`)
                  }
                }}
              >
                <CardContent className="py-3 px-4">
                  <div className="flex items-start gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <p className="font-medium text-foreground truncate">{debt.description}</p>
                        {isInstallment && (
                          <Badge variant="secondary" className="text-xs shrink-0">
                            {t('debts.installmentN', { n: debt.installmentNumber })}
                          </Badge>
                        )}
                        {isRecurring && debt.status !== 'PAGADA' && (
                          <Badge variant="outline" className="text-xs shrink-0 gap-1">
                            <Repeat className="h-2.5 w-2.5" />
                            {t('debts.recurring.enabled')}
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <DebtStatusBadge status={debt.status} />
                        {isCreditor && (
                          <span className="text-xs text-green-600 font-medium">
                            {t('debts.youAreCreditor')}
                          </span>
                        )}
                        {isDebtor && (
                          <span className="text-xs text-red-600 font-medium">
                            {t('debts.youAreDebtor')}
                          </span>
                        )}
                        {debt.dueDate && (
                          <span className="text-xs text-muted-foreground">
                            {t('debts.dueDate')}: {format(parseLocalDate(debt.dueDate), 'dd/MM/yyyy')}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-start gap-2 shrink-0">
                      <div className="text-right">
                        <CurrencyAmount
                          amount={debt.originalAmount}
                          currency={debt.originalCurrency}
                          className="font-semibold text-foreground block"
                        />
                        <span className="text-xs text-muted-foreground">{debt.originalCurrency}</span>
                      </div>
                      {isInstallmentParent && (
                        <button
                          className="mt-0.5 text-muted-foreground hover:text-foreground transition-colors"
                          onClick={(e) => {
                            e.stopPropagation()
                            setExpandedParents((prev) => {
                              const next = new Set(prev)
                              if (next.has(debt.id)) next.delete(debt.id)
                              else next.add(debt.id)
                              return next
                            })
                          }}
                          aria-label={isExpanded ? t('debts.collapseInstallments') : t('debts.expandInstallments')}
                        >
                          {isExpanded
                            ? <ChevronDown className="h-4 w-4" />
                            : <ChevronRight className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mini progress bar for active/partially paid debts */}
                  {(debt.status === 'ACTIVA' || debt.status === 'PARCIALMENTE_PAGADA') && (
                    <div className="mt-2 space-y-0.5">
                      <Progress
                        value={0}
                        className="h-1 opacity-30"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
              {isInstallmentParent && isExpanded && (
                <InstallmentRows parentDebt={debt} />
              )}
              </div>
            )
          })}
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
      <SplitExpenseDialog open={splitOpen} onOpenChange={setSplitOpen} />
      <CompensateDebtsDialog open={compensateOpen} onOpenChange={setCompensateOpen} />
    </div>
  )
}
