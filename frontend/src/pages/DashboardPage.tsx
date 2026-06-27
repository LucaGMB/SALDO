import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AlertTriangle, CreditCard, Inbox } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { listDebts } from '@/api/debts'
import { listReceived } from '@/api/invitations'
import type { DebtSummaryDto } from '@/types/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { DebtStatusBadge } from '@/components/DebtStatusBadge'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import { StatsSkeleton, ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { format } from 'date-fns'

export default function DashboardPage() {
  const { t } = useTranslation()
  const { user } = useAuthStore()

  const { data: activeDebts, isLoading: loadingActive } = useQuery({
    queryKey: ['debts', 'active'],
    queryFn: () => listDebts({ status: 'ACTIVA', size: 100 }),
    refetchInterval: 1000 * 30,
  })

  const { data: overdueDebts, isLoading: loadingOverdue } = useQuery({
    queryKey: ['debts', 'overdue'],
    queryFn: () => listDebts({ status: 'VENCIDA', size: 10 }),
    refetchInterval: 1000 * 30,
  })

  const { data: recentDebts, isLoading: loadingRecent } = useQuery({
    queryKey: ['debts', 'recent'],
    queryFn: () => listDebts({ sortBy: 'updatedAt', sortDir: 'desc', size: 5 }),
    refetchInterval: 1000 * 30,
  })

  const { data: receivedInvitations } = useQuery({
    queryKey: ['invitations', 'received'],
    queryFn: () => listReceived(),
    refetchInterval: 1000 * 30,
  })

  const pendingCount =
    receivedInvitations?.content.filter((i) => i.status === 'PENDIENTE').length ?? 0

  function computeBalances(debts: DebtSummaryDto[], userId: string) {
    const owedToMe: Record<string, number> = {}
    const iOwe: Record<string, number> = {}
    for (const d of debts) {
      const currency = d.originalCurrency
      if (d.creditorUserId === userId) {
        owedToMe[currency] = (owedToMe[currency] ?? 0) + d.originalAmount
      } else if (d.debtorUserId === userId) {
        iOwe[currency] = (iOwe[currency] ?? 0) + d.originalAmount
      }
    }
    return { owedToMe, iOwe }
  }

  const { owedToMe, iOwe } = computeBalances(activeDebts?.content ?? [], user?.id ?? '')
  const totalActive = activeDebts?.totalElements ?? 0

  const isLoading = loadingActive || loadingOverdue || loadingRecent

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          {user ? t('dashboard.welcome', { name: user.displayName || user.email }) : t('dashboard.title')}
        </h1>
      </div>

      {/* Pending invitations banner */}
      {pendingCount > 0 && (
        <div className="flex items-center justify-between p-4 rounded-lg bg-primary/10 border border-primary/20">
          <div className="flex items-center gap-2">
            <Inbox className="h-5 w-5 text-primary" />
            <span className="text-sm font-medium text-foreground">
              {t('dashboard.pendingInvitations')}: {pendingCount}
            </span>
          </div>
          <Button size="sm" variant="outline" asChild>
            <Link to="/app/invitations">{t('dashboard.viewAll')}</Link>
          </Button>
        </div>
      )}

      {/* Stats */}
      {isLoading ? (
        <StatsSkeleton />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('dashboard.totalOwed')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-0.5">
                {Object.keys(owedToMe).length === 0 ? (
                  <p className="text-2xl font-bold text-green-600">
                    <CurrencyAmount amount={0} currency={user?.preferredCurrency ?? 'USD'} />
                  </p>
                ) : (
                  Object.entries(owedToMe).map(([currency, amount]) => (
                    <p key={currency} className="text-2xl font-bold text-green-600">
                      <CurrencyAmount amount={amount} currency={currency} />
                    </p>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('dashboard.totalDebt')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-0.5">
                {Object.keys(iOwe).length === 0 ? (
                  <p className="text-2xl font-bold text-red-600">
                    <CurrencyAmount amount={0} currency={user?.preferredCurrency ?? 'USD'} />
                  </p>
                ) : (
                  Object.entries(iOwe).map(([currency, amount]) => (
                    <p key={currency} className="text-2xl font-bold text-red-600">
                      <CurrencyAmount amount={amount} currency={currency} />
                    </p>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('debts.active')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-foreground">{totalActive}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('dashboard.pendingInvitations')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-foreground">{pendingCount}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Overdue debts */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              {t('dashboard.overdueDebts')}
            </CardTitle>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/app/debts">{t('dashboard.viewAll')}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loadingOverdue ? (
              <ListSkeleton rows={3} />
            ) : (overdueDebts?.content.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('common.noData')}
              </p>
            ) : (
              <div className="space-y-2">
                {overdueDebts?.content.map((debt) => (
                  <Link
                    key={debt.id}
                    to={`/app/debts/${debt.id}`}
                    className="flex items-center justify-between p-2 rounded-md hover:bg-muted transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {debt.description}
                      </p>
                      {debt.dueDate && (
                        <p className="text-xs text-red-500">
                          {format(new Date(debt.dueDate), 'dd/MM/yyyy')}
                        </p>
                      )}
                    </div>
                    <CurrencyAmount
                      amount={debt.originalAmount}
                      currency={debt.originalCurrency}
                      className="text-sm font-semibold text-foreground ml-2 shrink-0"
                    />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary" />
              {t('dashboard.recentActivity')}
            </CardTitle>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/app/debts">{t('dashboard.viewAll')}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loadingRecent ? (
              <ListSkeleton rows={5} />
            ) : (recentDebts?.content.length ?? 0) === 0 ? (
              <EmptyState
                icon={CreditCard}
                title={t('dashboard.noActivity')}
                className="py-6"
              />
            ) : (
              <div className="space-y-2">
                {recentDebts?.content.map((debt) => (
                  <Link
                    key={debt.id}
                    to={`/app/debts/${debt.id}`}
                    className="flex items-center justify-between p-2 rounded-md hover:bg-muted transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {debt.description}
                      </p>
                      <DebtStatusBadge status={debt.status} className="mt-1" />
                    </div>
                    <CurrencyAmount
                      amount={debt.originalAmount}
                      currency={debt.originalCurrency}
                      className="text-sm font-semibold text-foreground ml-2 shrink-0"
                    />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
