import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarClock, Inbox } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { listDebts, getDebtStats } from '@/api/debts'
import { listReceived } from '@/api/invitations'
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

  const { data: stats, isLoading: loadingStats, isError: statsError } = useQuery({
    queryKey: ['debts', 'stats'],
    queryFn: () => getDebtStats(),
    refetchInterval: 1000 * 30,
  })

  const { data: overdueDebts, isLoading: loadingOverdue, isError: overdueError } = useQuery({
    queryKey: ['debts', 'attention'],
    queryFn: () => listDebts({ size: 50, sortBy: 'dueDate', sortDir: 'asc' }),
    refetchInterval: 1000 * 30,
  })

  const attentionDebts = useMemo(() => {
    if (!overdueDebts) return []
    const in30Days = new Date()
    in30Days.setDate(in30Days.getDate() + 30)
    return overdueDebts.content
      .filter((d) => {
        if (d.status === 'VENCIDA') return true
        if (!d.dueDate) return false
        return new Date(d.dueDate) <= in30Days && d.status !== 'PAGADA' && d.status !== 'ARCHIVADA'
      })
      .sort((a, b) => {
        if (a.status === 'VENCIDA' && b.status !== 'VENCIDA') return -1
        if (a.status !== 'VENCIDA' && b.status === 'VENCIDA') return 1
        return (a.dueDate ?? '').localeCompare(b.dueDate ?? '')
      })
      .slice(0, 10)
  }, [overdueDebts])

  const { data: upcomingInstallments, isLoading: loadingUpcoming } = useQuery({
    queryKey: ['debts', 'upcoming-installments'],
    queryFn: () => listDebts({ childOnly: true, sortBy: 'dueDate', sortDir: 'asc', size: 10 }),
    refetchInterval: 1000 * 30,
  })

  const { data: receivedInvitations } = useQuery({
    queryKey: ['invitations', 'received'],
    queryFn: () => listReceived(),
    refetchInterval: 1000 * 30,
  })

  const pendingCount =
    receivedInvitations?.content.filter((i) => i.status === 'PENDIENTE').length ?? 0

  const owedToMe = stats?.activeOwedToMe ?? {}
  const iOwe = stats?.activeIOwe ?? {}
  const futureOwedToMe = stats?.futureOwedToMe ?? {}
  const futureIOwe = stats?.futureIOwe ?? {}
  const nextMonthOwedToMe = stats?.nextMonthOwedToMe ?? {}
  const nextMonthIOwe = stats?.nextMonthIOwe ?? {}
  const isLoading = loadingStats || loadingOverdue || loadingUpcoming

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          {user ? t('dashboard.welcome', { name: user.displayName || user.email }) : t('dashboard.title')}
        </h1>
      </div>

      {(statsError || overdueError || recentError) && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {t('errors.loadError')}
        </div>
      )}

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

      {isLoading ? (
        <StatsSkeleton />
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t('dashboard.totalOwed')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col gap-0.5 min-w-0">
                  {Object.keys(owedToMe).length === 0 ? (
                    <p className="text-xl font-bold text-green-600 truncate">
                      <CurrencyAmount amount={0} currency={user?.preferredCurrency ?? 'ARS'} />
                    </p>
                  ) : (
                    Object.entries(owedToMe).map(([currency, amount]) => (
                      <p key={currency} className="text-xl font-bold text-green-600 truncate">
                        <CurrencyAmount amount={amount} currency={currency} />
                      </p>
                    ))
                  )}
                  {Object.entries(futureOwedToMe).map(([currency, amount]) => (
                    <p key={`f-${currency}`} className="text-xs text-purple-600 truncate">
                      + <CurrencyAmount amount={amount} currency={currency} /> {t('dashboard.futureLabel')}
                      {nextMonthOwedToMe[currency] != null && nextMonthOwedToMe[currency] > 0 && (
                        <span className="text-muted-foreground ml-1">
                          (<CurrencyAmount amount={nextMonthOwedToMe[currency]} currency={currency} /> {t('dashboard.nextMonthLabel')})
                        </span>
                      )}
                    </p>
                  ))}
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
                <div className="flex flex-col gap-0.5 min-w-0">
                  {Object.keys(iOwe).length === 0 ? (
                    <p className="text-xl font-bold text-red-600 truncate">
                      <CurrencyAmount amount={0} currency={user?.preferredCurrency ?? 'ARS'} />
                    </p>
                  ) : (
                    Object.entries(iOwe).map(([currency, amount]) => (
                      <p key={currency} className="text-xl font-bold text-red-600 truncate">
                        <CurrencyAmount amount={amount} currency={currency} />
                      </p>
                    ))
                  )}
                  {Object.entries(futureIOwe).map(([currency, amount]) => (
                    <p key={`f-${currency}`} className="text-xs text-purple-600 truncate">
                      + <CurrencyAmount amount={amount} currency={currency} /> {t('dashboard.futureLabel')}
                      {nextMonthIOwe[currency] != null && nextMonthIOwe[currency] > 0 && (
                        <span className="text-muted-foreground ml-1">
                          (<CurrencyAmount amount={nextMonthIOwe[currency]} currency={currency} /> {t('dashboard.nextMonthLabel')})
                        </span>
                      )}
                    </p>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t('debts.active')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-foreground">{stats?.activeCount ?? 0}</p>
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
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              {t('dashboard.upcomingOrOverdue')}
            </CardTitle>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/app/debts">{t('dashboard.viewAll')}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loadingOverdue ? (
              <ListSkeleton rows={3} />
            ) : attentionDebts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('dashboard.noUpcoming')}
              </p>
            ) : (
              <div className="space-y-2">
                {attentionDebts.map((debt) => (
                  <Link
                    key={debt.id}
                    to={`/app/debts/${debt.id}`}
                    className="flex items-center justify-between p-2 rounded-md hover:bg-muted transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {debt.description}
                      </p>
                      <div className="flex items-center gap-2">
                        {debt.status === 'VENCIDA' && (
                          <span className="text-xs font-medium text-red-500">{t('debts.overdue')}</span>
                        )}
                        {debt.dueDate && (
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(debt.dueDate), 'dd/MM/yyyy')}
                          </p>
                        )}
                      </div>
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              {t('dashboard.upcomingDebts')}
            </CardTitle>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/app/debts">{t('dashboard.viewAll')}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {loadingUpcoming ? (
              <ListSkeleton rows={5} />
            ) : (upcomingInstallments?.content.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('dashboard.noUpcoming')}
              </p>
            ) : (
              <div className="space-y-2">
                {upcomingInstallments?.content.map((debt) => (
                  <Link
                    key={debt.id}
                    to={`/app/debts/${debt.id}`}
                    className="flex items-center justify-between p-2 rounded-md hover:bg-muted transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {debt.installmentNumber != null
                          ? `${debt.description} - ${t('debts.installmentN', { n: debt.installmentNumber })}`
                          : debt.description}
                      </p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <DebtStatusBadge status={debt.status} />
                        {debt.dueDate ? (
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(debt.dueDate), 'dd/MM/yyyy')}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </div>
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
