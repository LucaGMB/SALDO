import { useState, useMemo } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Pencil, CheckSquare, Square, Loader2 } from 'lucide-react'
import { format } from 'date-fns'
import { getContact } from '@/api/contacts'
import { getContactDebts } from '@/api/contacts'
import { bulkPayDebts } from '@/api/debts'
import type { ContactDebtItemDto } from '@/types/api'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DebtStatusBadge } from '@/components/DebtStatusBadge'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import { ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { toast } from '@/hooks/useToast'
import { Users } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

export default function ContactDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()

  const [selected, setSelected] = useState<Set<string>>(new Set())

  const { data: contact, isLoading: loadingContact } = useQuery({
    queryKey: ['contacts', id],
    queryFn: () => getContact(id!),
    enabled: !!id,
  })

  const { data: debts, isLoading: loadingDebts } = useQuery({
    queryKey: ['contacts', id, 'debts'],
    queryFn: () => getContactDebts(id!),
    enabled: !!id,
  })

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

  const isInstallmentParent = (d: ContactDebtItemDto) =>
    d.installmentCount != null && d.installmentCount > 0

  const payableDebts = useMemo(
    () => (debts ?? []).filter((d) => !isInstallmentParent(d)),
    [debts]
  )

  const selectedTotals = useMemo(() => {
    const totals: Record<string, number> = {}
    for (const d of payableDebts) {
      if (!selected.has(d.id)) continue
      const currency = d.settlementCurrency ?? d.originalCurrency
      totals[currency] = (totals[currency] ?? 0) + d.remainingBalance
    }
    return totals
  }, [selected, payableDebts])

  const balanceSummary = useMemo(() => {
    const owedToMe: Record<string, number> = {}
    const iOwe: Record<string, number> = {}
    for (const d of debts ?? []) {
      const currency = d.settlementCurrency ?? d.originalCurrency
      const isCreditor = d.creditorUserId === user?.id
      if (isCreditor) {
        owedToMe[currency] = (owedToMe[currency] ?? 0) + d.remainingBalance
      } else {
        iOwe[currency] = (iOwe[currency] ?? 0) + d.remainingBalance
      }
    }
    return { owedToMe, iOwe }
  }, [debts, user?.id])

  function toggleDebt(debtId: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(debtId)) next.delete(debtId)
      else next.add(debtId)
      return next
    })
  }

  function toggleAll() {
    if (selected.size === payableDebts.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(payableDebts.map((d) => d.id)))
    }
  }

  const allSelected = payableDebts.length > 0 && selected.size === payableDebts.length

  const isLoading = loadingContact || loadingDebts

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
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            {contact ? t('contacts.debtsWith', { name: contactName }) : t('contacts.title')}
          </CardTitle>
          {payableDebts.length > 0 && (
            <Button variant="ghost" size="sm" onClick={toggleAll} className="text-xs">
              {allSelected ? (
                <CheckSquare className="h-4 w-4 mr-1" />
              ) : (
                <Square className="h-4 w-4 mr-1" />
              )}
              {allSelected ? t('common.clear') : t('common.total')}
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            <ListSkeleton rows={4} />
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
              const currency = debt.settlementCurrency ?? debt.originalCurrency

              return (
                <div
                  key={debt.id}
                  className={`flex items-start gap-3 p-3 rounded-md border transition-colors ${
                    !isParent ? 'cursor-pointer hover:bg-muted/60' : 'opacity-70'
                  } ${isSelected ? 'bg-primary/5 border-primary/30' : 'border-transparent'}`}
                  onClick={() => !isParent && toggleDebt(debt.id)}
                >
                  <div className="mt-0.5 shrink-0">
                    {isParent ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="h-4 w-4 rounded border border-muted-foreground/30 bg-muted" />
                        </TooltipTrigger>
                        <TooltipContent>{t('contacts.installmentParentNote')}</TooltipContent>
                      </Tooltip>
                    ) : isSelected ? (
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
                          {format(new Date(debt.dueDate), 'dd/MM/yyyy')}
                        </span>
                      )}
                      {isParent && (
                        <span className="text-xs text-muted-foreground">
                          {debt.installmentCount} cuotas
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-foreground">
                      <CurrencyAmount amount={debt.remainingBalance} currency={currency} />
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
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t shadow-lg flex items-center justify-between gap-4 z-10">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              {selected.size} {t('contacts.selectDebts')}
            </p>
            <div className="flex gap-3 flex-wrap">
              {Object.entries(selectedTotals).map(([currency, amount]) => (
                <p key={currency} className="text-sm font-bold text-foreground">
                  <CurrencyAmount amount={amount} currency={currency} />
                </p>
              ))}
            </div>
          </div>
          <Button
            onClick={() => doBulkPay(Array.from(selected))}
            disabled={paying}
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

      {selected.size > 0 && <div className="h-20" />}
    </div>
  )
}
