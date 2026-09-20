import { useState, useMemo, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useQueries, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Pencil, CheckSquare, Square, Loader2, ChevronDown, ChevronRight, CalendarClock, Users } from 'lucide-react'
import { format } from 'date-fns'
import { parseLocalDate } from '@/lib/utils'
import { getContact, getContactDebts } from '@/api/contacts'
import { bulkPayDebts, listInstallments } from '@/api/debts'
import { updateMe } from '@/api/users'
import type { ContactDebtItemDto, InstallmentSummaryDto } from '@/types/api'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DebtStatusBadge } from '@/components/DebtStatusBadge'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import { DualCurrencyAmount } from '@/components/DualCurrencyAmount'
import { ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { toast } from '@/hooks/useToast'

const SELECTABLE_INSTALLMENT_STATUSES = new Set(['ACTIVA', 'PARCIALMENTE_PAGADA', 'VENCIDA', 'FUTURA'])

export default function ContactDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, setUser } = useAuthStore()

  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [expandedParents, setExpandedParents] = useState<Set<string>>(new Set())

  const { data: contact, isLoading: loadingContact, isError: contactError } = useQuery({
    queryKey: ['contacts', id],
    queryFn: () => getContact(id!),
    enabled: !!id,
  })

  const { data: debts, isLoading: loadingDebts, isError: debtsError } = useQuery({
    queryKey: ['contacts', id, 'debts'],
    queryFn: () => getContactDebts(id!),
    enabled: !!id,
  })

  // A card debt is a single standalone debt, not an installment parent.
  const isInstallmentParent = (d: ContactDebtItemDto) =>
    d.installmentCount != null && d.installmentCount > 0 && d.cardId == null

  const allParentIds = useMemo(() => (debts ?? []).filter(isInstallmentParent).map(d => d.id), [debts])

  const installmentQueryResults = useQueries({
    queries: allParentIds.map((parentId) => ({
      queryKey: ['debts', parentId, 'installments'],
      queryFn: () => listInstallments(parentId),
    })),
  })

  const installmentsMap = useMemo(() => {
    const map: Record<string, InstallmentSummaryDto[]> = {}
    allParentIds.forEach((parentId, idx) => {
      const data = installmentQueryResults[idx]?.data
      if (data) map[parentId] = data
    })
    return map
  }, [allParentIds, installmentQueryResults])

  const { mutate: doBulkPay, isPending: paying } = useMutation({
    mutationFn: (ids: string[]) => bulkPayDebts(ids),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts', id, 'debts'] })
      void queryClient.invalidateQueries({ queryKey: ['contacts', 'balances'] })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      setSelected(new Set())
      toast({ title: t('contacts.bulkPaySuccess') })
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  const contactName = contact
    ? `${contact.firstName}${contact.lastName ? ` ${contact.lastName}` : ''}`
    : ''

  const payableDebts = useMemo(
    () => (debts ?? []).filter((d) => !isInstallmentParent(d)),
    [debts]
  )

  const allSelectableIds = useMemo(() => {
    const ids: string[] = payableDebts.map((d) => d.id)
    Object.values(installmentsMap).forEach((installments) => {
      installments.forEach((inst) => {
        if (SELECTABLE_INSTALLMENT_STATUSES.has(inst.status)) ids.push(inst.id)
      })
    })
    return ids
  }, [payableDebts, installmentsMap])

  const balanceSummary = useMemo(() => {
    const owedToMe: Record<string, number> = {}
    const iOwe: Record<string, number> = {}
    for (const d of debts ?? []) {
      // remainingBalance is expressed in the debt's original currency.
      const currency = d.originalCurrency
      const isCreditor = d.creditorUserId === user?.id
      if (isCreditor) {
        owedToMe[currency] = (owedToMe[currency] ?? 0) + d.remainingBalance
      } else {
        iOwe[currency] = (iOwe[currency] ?? 0) + d.remainingBalance
      }
    }
    return { owedToMe, iOwe }
  }, [debts, user?.id])

  const netBySelectedCurrency = useMemo(() => {
    const result: Record<string, { owedToMe: number; iOwe: number; net: number }> = {}

    for (const debtId of selected) {
      const debt = payableDebts.find((d) => d.id === debtId)
      if (debt) {
        const currency = debt.originalCurrency
        const isCreditor = debt.creditorUserId === user?.id
        if (!result[currency]) result[currency] = { owedToMe: 0, iOwe: 0, net: 0 }
        if (isCreditor) result[currency].owedToMe += debt.remainingBalance
        else result[currency].iOwe += debt.remainingBalance
        result[currency].net = result[currency].owedToMe - result[currency].iOwe
        continue
      }

      let found = false
      for (const [parentId, installments] of Object.entries(installmentsMap)) {
        if (found) break
        const inst = installments.find((i) => i.id === debtId)
        if (inst) {
          found = true
          const parentDebt = (debts ?? []).find((d) => d.id === parentId)
          if (!parentDebt) break
          const currency = inst.currency
          const remaining = Math.max(0, inst.amount - inst.amountPaid)
          const isCreditor = parentDebt.creditorUserId === user?.id
          if (!result[currency]) result[currency] = { owedToMe: 0, iOwe: 0, net: 0 }
          if (isCreditor) result[currency].owedToMe += remaining
          else result[currency].iOwe += remaining
          result[currency].net = result[currency].owedToMe - result[currency].iOwe
        }
      }
    }

    return result
  }, [selected, payableDebts, installmentsMap, debts, user?.id])

  function toggleDebt(debtId: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(debtId)) next.delete(debtId)
      else next.add(debtId)
      return next
    })
  }

  function toggleInstallment(instId: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(instId)) next.delete(instId)
      else next.add(instId)
      return next
    })
  }

  function toggleParent(parentId: string) {
    setExpandedParents((prev) => {
      const next = new Set(prev)
      if (next.has(parentId)) next.delete(parentId)
      else next.add(parentId)
      return next
    })
  }

  function toggleAll() {
    if (allSelectableIds.length > 0 && selected.size === allSelectableIds.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(allSelectableIds))
    }
  }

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

  const allSelected = allSelectableIds.length > 0 && selected.size === allSelectableIds.length
  const allExpanded = allParentIds.length > 0 && expandedParents.size === allParentIds.length
  const isLoading = loadingContact || loadingDebts

  if (!loadingContact && !contact) {
    return (
      <EmptyState
        icon={Users}
        title={t('errors.notFound')}
        action={{ label: t('common.back'), onClick: () => navigate('/app/contacts') }}
      />
    )
  }

  function toggleAllParents() {
    if (allExpanded) {
      setExpandedParents(new Set())
      savePreference(false)
    } else {
      setExpandedParents(new Set(allParentIds))
      savePreference(true)
    }
  }

  function handlePayToday() {
    const ids = new Set<string>()
    for (const debt of payableDebts) {
      if (['ACTIVA', 'VENCIDA', 'PARCIALMENTE_PAGADA'].includes(debt.status)) {
        ids.add(debt.id)
      }
    }
    for (const installments of Object.values(installmentsMap)) {
      for (const inst of installments) {
        if (['ACTIVA', 'VENCIDA', 'PARCIALMENTE_PAGADA'].includes(inst.status)) {
          ids.add(inst.id)
        }
      }
    }
    setSelected(ids)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/app/contacts')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          {loadingContact ? (
            <div className="h-7 w-32 bg-muted animate-pulse rounded" />
          ) : (
            <h1 className="text-2xl font-bold text-foreground truncate">
              {contactName}
            </h1>
          )}
        </div>
        {contact && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/app/contacts', { state: { editId: contact.id } })}
          >
            <Pencil className="h-4 w-4 mr-1" />
            {t('common.edit')}
          </Button>
        )}
      </div>

      {contactError && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {t('errors.loadError')}
        </div>
      )}

      {!isLoading && (Object.keys(balanceSummary.owedToMe).length > 0 || Object.keys(balanceSummary.iOwe).length > 0) && (
        <div className="grid grid-cols-2 gap-3">
          {Object.keys(balanceSummary.owedToMe).length > 0 && (
            <Card>
              <CardHeader className="pb-1 pt-3 px-4">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {t('contacts.owedToMe')}
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-3 px-4">
                {Object.entries(balanceSummary.owedToMe).map(([currency, amount]) => (
                  <p key={currency} className="text-lg font-bold text-green-600 truncate">
                    <CurrencyAmount amount={amount} currency={currency} />
                  </p>
                ))}
              </CardContent>
            </Card>
          )}
          {Object.keys(balanceSummary.iOwe).length > 0 && (
            <Card>
              <CardHeader className="pb-1 pt-3 px-4">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  {t('contacts.iOwe')}
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-3 px-4">
                {Object.entries(balanceSummary.iOwe).map(([currency, amount]) => (
                  <p key={currency} className="text-lg font-bold text-red-600 truncate">
                    <CurrencyAmount amount={amount} currency={currency} />
                  </p>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base">
            {contact ? t('contacts.debtsWith', { name: contactName }) : t('contacts.title')}
          </CardTitle>
          <div className="flex items-center gap-1 flex-wrap">
            {allSelectableIds.length > 0 && (
              <Button variant="ghost" size="sm" onClick={toggleAll} className="text-xs">
                {allSelected ? (
                  <CheckSquare className="h-4 w-4 mr-1" />
                ) : (
                  <Square className="h-4 w-4 mr-1" />
                )}
                {allSelected ? t('common.clear') : t('common.total')}
              </Button>
            )}
            {allSelectableIds.length > 0 && (
              <Button variant="outline" size="sm" onClick={handlePayToday} className="text-xs">
                <CalendarClock className="h-4 w-4 mr-1" />
                {t('contacts.payToday')}
              </Button>
            )}
            {allParentIds.length > 0 && (
              <Button variant="ghost" size="sm" onClick={toggleAllParents} className="text-xs">
                {allExpanded ? (
                  <ChevronDown className="h-4 w-4 mr-1" />
                ) : (
                  <ChevronRight className="h-4 w-4 mr-1" />
                )}
                {allExpanded ? t('contacts.collapseAll') : t('contacts.expandAll')}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : debtsError ? (
            <EmptyState
              icon={Users}
              title={t('errors.loadError')}
              className="py-6"
            />
          ) : (debts ?? []).length === 0 ? (
            <EmptyState
              icon={Users}
              title={t('contacts.noDebtsWithContact')}
              className="py-6"
            />
          ) : (
            (debts ?? []).map((debt) => {
              const isParent = isInstallmentParent(debt)
              const isSelected = selected.has(debt.id)
              const isCreditor = debt.creditorUserId === user?.id
              // Amounts (originalAmount / remainingBalance) are in the original currency;
              // the settlement rate lets us also show the transfer-currency equivalent.
              const settlementRate = debt.manualExchangeRate ?? debt.estimatedExchangeRate
              const isExpanded = expandedParents.has(debt.id)
              const loadedInstallments = installmentsMap[debt.id]

              if (isParent) {
                return (
                  <div key={debt.id}>
                    <div
                      className="flex items-start gap-3 p-3 rounded-md border border-transparent hover:bg-muted/40 transition-colors cursor-pointer"
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleParent(debt.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          toggleParent(debt.id)
                        }
                      }}
                    >
                      <div className="mt-0.5 shrink-0 text-muted-foreground">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={`/app/debts/${debt.id}`}
                            className="font-medium text-foreground text-sm hover:underline truncate"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {debt.description}
                          </Link>
                          <DebtStatusBadge status={debt.status} />
                          <Badge variant="outline" className="text-xs">
                            {debt.installmentCount} {t('debts.installments')}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-1 flex-wrap">
                          <Badge variant="outline" className={`text-xs ${isCreditor ? 'text-green-600' : 'text-red-600'}`}>
                            {isCreditor ? t('contacts.owedToMe') : t('contacts.iOwe')}
                          </Badge>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold text-foreground">
                          <DualCurrencyAmount
                            amount={debt.originalAmount}
                            originalCurrency={debt.originalCurrency}
                            settlementCurrency={debt.settlementCurrency}
                            exchangeRate={settlementRate}
                          />
                        </p>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pl-4 border-l-2 border-muted ml-4 space-y-1 py-1">
                        {!loadedInstallments ? (
                          <div className="pl-3 py-2 text-xs text-muted-foreground">{t('common.loading')}</div>
                        ) : loadedInstallments.length === 0 ? (
                          <div className="pl-3 py-2 text-xs text-muted-foreground">{t('debts.noInstallments')}</div>
                        ) : (
                          loadedInstallments.map((inst) => {
                            const selectable = SELECTABLE_INSTALLMENT_STATUSES.has(inst.status)
                            const instSelected = selected.has(inst.id)
                            const instRemaining = Math.max(0, inst.amount - inst.amountPaid)
                            return (
                              <div
                                key={inst.id}
                                className={`flex items-center gap-3 px-3 py-2 rounded-md border transition-colors ${
                                  selectable ? 'cursor-pointer hover:bg-muted/60' : 'opacity-60'
                                } ${instSelected ? 'bg-primary/5 border-primary/30' : 'border-transparent'}`}
                                role={selectable ? 'button' : undefined}
                                tabIndex={selectable ? 0 : undefined}
                                onClick={() => selectable && toggleInstallment(inst.id)}
                                onKeyDown={(e) => {
                                  if (selectable && (e.key === 'Enter' || e.key === ' ')) {
                                    e.preventDefault()
                                    toggleInstallment(inst.id)
                                  }
                                }}
                              >
                                <div className="shrink-0">
                                  {selectable ? (
                                    instSelected ? (
                                      <CheckSquare className="h-4 w-4 text-primary" />
                                    ) : (
                                      <Square className="h-4 w-4 text-muted-foreground" />
                                    )
                                  ) : (
                                    <div className="h-4 w-4 rounded border border-muted-foreground/20 bg-muted" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium text-foreground">
                                      {t('debts.installmentN', { n: inst.number })}
                                    </span>
                                    <DebtStatusBadge status={inst.status} />
                                    {inst.dueDate && (
                                      <span className="text-xs text-muted-foreground">
                                        {format(parseLocalDate(inst.dueDate), 'dd/MM/yyyy')}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="shrink-0 text-right">
                                  <p className="text-sm font-semibold text-foreground">
                                    <CurrencyAmount amount={instRemaining} currency={inst.currency} />
                                  </p>
                                  {inst.amountPaid > 0 && (
                                    <p className="text-xs text-muted-foreground line-through">
                                      <CurrencyAmount amount={inst.amount} currency={inst.currency} />
                                    </p>
                                  )}
                                </div>
                              </div>
                            )
                          })
                        )}
                      </div>
                    )}
                  </div>
                )
              }

              return (
                <div
                  key={debt.id}
                  className={`flex items-start gap-3 p-3 rounded-md border transition-colors cursor-pointer hover:bg-muted/60 ${
                    isSelected ? 'bg-primary/5 border-primary/30' : 'border-transparent'
                  }`}
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleDebt(debt.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleDebt(debt.id)
                    }
                  }}
                >
                  <div className="mt-0.5 shrink-0">
                    {isSelected ? (
                      <CheckSquare className="h-4 w-4 text-primary" />
                    ) : (
                      <Square className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        to={`/app/debts/${debt.id}`}
                        className="font-medium text-foreground text-sm hover:underline truncate"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {debt.description}
                      </Link>
                      <DebtStatusBadge status={debt.status} />
                    </div>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <Badge variant="outline" className={`text-xs ${isCreditor ? 'text-green-600' : 'text-red-600'}`}>
                        {isCreditor ? t('contacts.owedToMe') : t('contacts.iOwe')}
                      </Badge>
                      {debt.dueDate && (
                        <span className="text-xs text-muted-foreground">
                          {format(parseLocalDate(debt.dueDate), 'dd/MM/yyyy')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-foreground">
                      <DualCurrencyAmount
                        amount={debt.remainingBalance}
                        originalCurrency={debt.originalCurrency}
                        settlementCurrency={debt.settlementCurrency}
                        exchangeRate={settlementRate}
                      />
                    </p>
                    {debt.remainingBalance !== debt.originalAmount && (
                      <p className="text-xs text-muted-foreground line-through">
                        <CurrencyAmount amount={debt.originalAmount} currency={debt.originalCurrency} />
                      </p>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      {selected.size > 0 && (
        <div
          className="fixed bottom-0 right-0 p-3 sm:p-4 bg-background border-t shadow-lg flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-4 z-10"
          style={{ left: 'var(--sidebar-width, 0px)' }}
        >
          <div className="min-w-0 overflow-hidden flex-1">
            <p className="text-sm font-medium text-foreground flex items-center gap-1">
              <span className="shrink-0">{selected.size}</span>
              <span className="truncate">{t('contacts.selectDebts')}</span>
            </p>
            <div className="flex flex-col gap-0.5">
              {Object.entries(netBySelectedCurrency).map(([currency, { owedToMe, iOwe, net }]) => (
                <div key={currency} className="text-xs text-muted-foreground truncate">
                  <span className="font-medium text-foreground">{currency}</span>
                  {owedToMe > 0 && (
                    <span className="ml-1 text-green-600">
                      {t('contacts.owedToMe')}: <CurrencyAmount amount={owedToMe} currency={currency} />
                    </span>
                  )}
                  {iOwe > 0 && (
                    <span className="ml-1 text-red-600">
                      {t('contacts.iOwe')}: <CurrencyAmount amount={iOwe} currency={currency} />
                    </span>
                  )}
                  <span className={`ml-1 font-medium ${net > 0 ? 'text-green-600' : net < 0 ? 'text-red-600' : 'text-muted-foreground'}`}>
                    {net === 0
                      ? t('contacts.netZero')
                      : net > 0
                      ? <>{t('contacts.netPositive')} <CurrencyAmount amount={Math.abs(net)} currency={currency} /></>
                      : <>{t('contacts.netNegative')} <CurrencyAmount amount={Math.abs(net)} currency={currency} /></>
                    }
                  </span>
                </div>
              ))}
            </div>
          </div>
          <Button
            onClick={() => doBulkPay(Array.from(selected))}
            disabled={paying}
            className="shrink-0 w-full sm:w-auto"
          >
            {paying ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CheckSquare className="h-4 w-4 mr-2" />
            )}
            {t('contacts.markAsPaid')}
          </Button>
        </div>
      )}

      {selected.size > 0 && <div className="h-24" />}
    </div>
  )
}
