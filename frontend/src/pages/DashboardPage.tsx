import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  TrendingUp,
  Landmark,
  PieChart,
  Split,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  CalendarClock,
  Inbox,
  Sparkles,
  Wallet,
  ArrowLeftRight,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { listDebts, getDebtStats } from '@/api/debts'
import { listAccounts } from '@/api/accounts'
import { getPortfolioSummary } from '@/api/investments'
import { getMovementStats } from '@/api/movements'
import { getMarketQuotes } from '@/api/market'
import { listReceived } from '@/api/invitations'
import { MarketQuotesBar } from '@/components/market/MarketQuotesBar'
import { CreateMovementDialog } from '@/pages/movements/CreateMovementDialog'
import { SplitExpenseDialog } from '@/pages/debts/SplitExpenseDialog'
import { CreateHoldingDialog } from '@/pages/investments/CreateHoldingDialog'
import { CreateAccountDialog } from '@/pages/accounts/CreateAccountDialog'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import { StatsSkeleton } from '@/components/LoadingSkeleton'
import { format } from 'date-fns'
import { parseLocalDate } from '@/lib/utils'
import { useTranslation } from 'react-i18next'

export default function DashboardPage() {
  const { t } = useTranslation()
  const { user } = useAuthStore()

  // Quick Action Dialogs state
  const [movementDialogOpen, setMovementDialogOpen] = useState(false)
  const [splitDialogOpen, setSplitDialogOpen] = useState(false)
  const [holdingDialogOpen, setHoldingDialogOpen] = useState(false)
  const [accountDialogOpen, setAccountDialogOpen] = useState(false)

  // Preferred display currency for consolidated net worth ('USD' | 'ARS')
  const [netWorthDisplayCurrency, setNetWorthDisplayCurrency] = useState<'USD' | 'ARS'>('USD')

  // 1. Cuentas
  const { data: accounts = [], isLoading: loadingAccounts } = useQuery({
    queryKey: ['accounts', false],
    queryFn: () => listAccounts(false),
    refetchInterval: 1000 * 30,
  })

  // 2. Resumen de Inversiones (Portafolio consolidado)
  const { data: portfolio, isLoading: loadingPortfolio } = useQuery({
    queryKey: ['portfolio-summary'],
    queryFn: () => getPortfolioSummary(),
    refetchInterval: 1000 * 30,
  })

  // 3. Deudas y Préstamos
  const { data: debtStats, isLoading: loadingDebtStats } = useQuery({
    queryKey: ['debts', 'stats'],
    queryFn: () => getDebtStats(),
    refetchInterval: 1000 * 30,
  })

  const { data: overdueDebts } = useQuery({
    queryKey: ['debts', 'overdue'],
    queryFn: () => listDebts({ status: 'VENCIDA', size: 10 }),
    refetchInterval: 1000 * 30,
  })

  const { data: upcomingInstallments } = useQuery({
    queryKey: ['debts', 'upcoming-installments'],
    queryFn: () => listDebts({ childOnly: true, sortBy: 'dueDate', sortDir: 'asc', size: 6 }),
    refetchInterval: 1000 * 30,
  })

  // 4. Movimientos del mes actual (Flujo de Caja)
  const currentMonthStart = useMemo(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
  }, [])

  const currentMonthEnd = useMemo(() => {
    const d = new Date()
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  }, [])

  const { data: movementStats } = useQuery({
    queryKey: ['movements', 'stats', currentMonthStart, currentMonthEnd],
    queryFn: () => getMovementStats(currentMonthStart, currentMonthEnd),
  })

  // 5. Cotizaciones de mercado
  const { data: marketQuotes = [] } = useQuery({
    queryKey: ['market-quotes'],
    queryFn: () => getMarketQuotes(),
  })

  const { data: receivedInvitations } = useQuery({
    queryKey: ['invitations', 'received'],
    queryFn: () => listReceived(),
  })

  const pendingInvitationsCount =
    receivedInvitations?.content.filter((i) => i.status === 'PENDIENTE').length ?? 0

  const attentionDebts = useMemo(() => {
    if (!overdueDebts) return []
    return overdueDebts.content
      .filter((d) => d.status === 'VENCIDA')
      .slice(0, 6)
  }, [overdueDebts])

  // Exchange rate USD MEP or Blue for conversions
  const mepRate = useMemo(() => {
    const quote = marketQuotes.find(q => q.symbol === 'USD_MEP')
    return quote ? quote.price : 1390
  }, [marketQuotes])

  // Calculation of Consolidated Net Worth (Patrimonio Neto Consolidado)
  const netWorthData = useMemo(() => {
    // A. Cuentas bancarias y billeteras (only accounts with includeInNetWorth = true)
    let accountsTotalUsd = 0
    accounts
      .filter(a => a.includeInNetWorth && !a.archived)
      .forEach(a => {
        const bal = a.currentBalance
        if (a.currency === 'USD' || a.currency === 'USDT') {
          accountsTotalUsd += bal
        } else {
          accountsTotalUsd += mepRate > 0 ? bal / mepRate : 0
        }
      })

    // B. Inversiones
    const investmentsTotalUsd = portfolio?.totalValueUsd ?? 0

    // C. Deudas a favor (Me deben activas)
    let owedToMeUsd = 0
    if (debtStats?.activeOwedToMe) {
      Object.entries(debtStats.activeOwedToMe).forEach(([curr, amount]) => {
        if (curr === 'USD' || curr === 'USDT') {
          owedToMeUsd += amount
        } else {
          owedToMeUsd += mepRate > 0 ? amount / mepRate : 0
        }
      })
    }

    // D. Deudas en contra (Debo activas)
    let iOweUsd = 0
    if (debtStats?.activeIOwe) {
      Object.entries(debtStats.activeIOwe).forEach(([curr, amount]) => {
        if (curr === 'USD' || curr === 'USDT') {
          iOweUsd += amount
        } else {
          iOweUsd += mepRate > 0 ? amount / mepRate : 0
        }
      })
    }

    // Net Worth Consolidado:
    const totalNetWorthUsd = accountsTotalUsd + investmentsTotalUsd + owedToMeUsd - iOweUsd
    const totalNetWorthArs = totalNetWorthUsd * mepRate

    return {
      totalNetWorthUsd,
      totalNetWorthArs,
      accountsTotalUsd,
      investmentsTotalUsd,
      owedToMeUsd,
      iOweUsd,
    }
  }, [accounts, portfolio, debtStats, mepRate])

  // Cash Flow Calculations for current month
  const cashFlowMonth = useMemo(() => {
    const incomeArs = movementStats?.totalIncomeByCurrency?.['ARS'] ?? 0
    const expenseArs = movementStats?.totalExpenseByCurrency?.['ARS'] ?? 0
    const netArs = movementStats?.netCashFlowByCurrency?.['ARS'] ?? (incomeArs - expenseArs)

    const incomeUsd = movementStats?.totalIncomeByCurrency?.['USD'] ?? 0
    const expenseUsd = movementStats?.totalExpenseByCurrency?.['USD'] ?? 0
    const netUsd = movementStats?.netCashFlowByCurrency?.['USD'] ?? (incomeUsd - expenseUsd)

    return {
      incomeArs,
      expenseArs,
      netArs,
      incomeUsd,
      expenseUsd,
      netUsd,
    }
  }, [movementStats])

  const isLoading = loadingAccounts || loadingPortfolio || loadingDebtStats

  if (isLoading) {
    return <StatsSkeleton />
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Welcome & Top Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {user?.displayName ? t('dashboard.welcome', { name: user.displayName }) : t('dashboard.title')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t('dashboard.subtitle')}
          </p>
        </div>

        {/* Quick Actions Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => setMovementDialogOpen(true)}
            className="gap-1.5 bg-primary text-primary-foreground shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>{t('dashboard.quickActionMovement')}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSplitDialogOpen(true)}
            className="gap-1.5"
          >
            <Split className="h-4 w-4" />
            <span>{t('dashboard.quickActionSplit')}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setHoldingDialogOpen(true)}
            className="gap-1.5"
          >
            <TrendingUp className="h-4 w-4 text-primary" />
            <span>{t('dashboard.quickActionInvestment')}</span>
          </Button>
        </div>
      </div>

      {/* Live Market Rates Bar */}
      <MarketQuotesBar />

      {/* Pending Invitations Alert */}
      {pendingInvitationsCount > 0 && (
        <div className="flex items-center justify-between p-3.5 px-4 rounded-xl bg-primary/10 border border-primary/20 text-sm">
          <div className="flex items-center gap-2.5">
            <Inbox className="h-5 w-5 text-primary" />
            <span className="font-medium text-foreground">
              {t('dashboard.pendingInvitations', { count: pendingInvitationsCount })}
            </span>
          </div>
          <Button size="sm" variant="outline" asChild className="h-8 text-xs">
            <Link to="/app/invitations">{t('dashboard.viewInvitations')}</Link>
          </Button>
        </div>
      )}

      {/* CONSOLIDATED NET WORTH HERO CARD */}
      <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 shadow-md">
        <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
          <Landmark className="h-48 w-48 text-primary" />
        </div>

        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs uppercase font-semibold tracking-wider text-primary border-primary/30">
                {t('dashboard.netWorthTitle')}
              </Badge>
              <span className="text-xs text-muted-foreground hidden sm:inline">
                {t('dashboard.netWorthFormula')}
              </span>
            </div>

            {/* Currency toggle */}
            <div className="flex items-center rounded-lg border bg-muted/50 p-0.5 text-xs">
              <button
                onClick={() => setNetWorthDisplayCurrency('USD')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  netWorthDisplayCurrency === 'USD' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground'
                }`}
              >
                USD
              </button>
              <button
                onClick={() => setNetWorthDisplayCurrency('ARS')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  netWorthDisplayCurrency === 'ARS' ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground'
                }`}
              >
                ARS
              </button>
            </div>
          </div>

          <div className="pt-2">
            {netWorthDisplayCurrency === 'USD' ? (
              <div className="space-y-1">
                <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                  USD ${netWorthData.totalNetWorthUsd.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-xs sm:text-sm text-muted-foreground font-medium">
                  ≈ ${netWorthData.totalNetWorthArs.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ARS ({t('dashboard.mepRate')}: ${mepRate})
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
                  ${netWorthData.totalNetWorthArs.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ARS
                </div>
                <div className="text-xs sm:text-sm text-muted-foreground font-medium">
                  ≈ USD ${netWorthData.totalNetWorthUsd.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            )}
          </div>
        </CardHeader>

        {/* Breakdown Row */}
        <CardContent className="pt-2 border-t border-border/60">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="space-y-1">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-blue-500" /> Cuentas / Liquidez:
              </span>
              <p className="text-sm font-bold text-foreground">
                USD ${netWorthData.accountsTotalUsd.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-500" /> Inversiones en Cartera:
              </span>
              <p className="text-sm font-bold text-foreground">
                USD ${netWorthData.investmentsTotalUsd.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <ArrowUpRight className="h-3.5 w-3.5 text-green-600" /> Me Deben (Activas):
              </span>
              <p className="text-sm font-bold text-green-600 dark:text-green-400">
                +USD ${netWorthData.owedToMeUsd.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <ArrowDownRight className="h-3.5 w-3.5 text-red-600" /> Debo (Activas):
              </span>
              <p className="text-sm font-bold text-red-600 dark:text-red-400">
                -USD ${netWorthData.iOweUsd.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2-COLUMN MAIN GRID: CASH FLOW & INVESTMENTS RADAR */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Cash Flow Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <ArrowLeftRight className="h-4 w-4 text-primary" /> {t('dashboard.cashFlowTitle')}
              </CardTitle>
              <CardDescription className="text-xs">
                Ingresos vs Gastos registrados en cuentas y billeteras
              </CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild className="h-8 text-xs">
              <Link to="/app/movements" className="gap-1">
                <span>Ver Movimientos</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-muted/40 border space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground block">Ingresos</span>
                <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 block">
                  ${cashFlowMonth.incomeArs.toLocaleString('es-AR')}
                </span>
                {cashFlowMonth.incomeUsd > 0 && (
                  <span className="text-[10px] text-muted-foreground block">+USD ${cashFlowMonth.incomeUsd}</span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-muted/40 border space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground block">Gastos</span>
                <span className="text-sm font-bold text-red-600 dark:text-red-400 block">
                  ${cashFlowMonth.expenseArs.toLocaleString('es-AR')}
                </span>
                {cashFlowMonth.expenseUsd > 0 && (
                  <span className="text-[10px] text-muted-foreground block">+USD ${cashFlowMonth.expenseUsd}</span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-muted/40 border space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground block">Ahorro Neto</span>
                <span className={`text-sm font-bold block ${
                  cashFlowMonth.netArs >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                }`}>
                  {cashFlowMonth.netArs >= 0 ? '+' : ''}${cashFlowMonth.netArs.toLocaleString('es-AR')}
                </span>
                <span className="text-[10px] text-muted-foreground block">
                  {cashFlowMonth.incomeArs > 0 ? `${((cashFlowMonth.netArs / cashFlowMonth.incomeArs) * 100).toFixed(0)}% tasa de ahorro` : '—'}
                </span>
              </div>
            </div>

            {/* Quick action within cash flow */}
            <div className="flex items-center justify-between pt-2 border-t text-xs">
              <span className="text-muted-foreground">¿Hiciste una compra o cobraste dinero?</span>
              <Button size="sm" variant="outline" onClick={() => setMovementDialogOpen(true)} className="h-7 text-xs gap-1">
                <Plus className="h-3 w-3" /> Cargar transacción
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Investment Portfolio & Radar Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <PieChart className="h-4 w-4 text-primary" /> Radar de Inversiones y Oportunidades
              </CardTitle>
              <CardDescription className="text-xs">
                Asignación de capital vs objetivo y tesis destacadas
              </CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild className="h-8 text-xs">
              <Link to="/app/investments" className="gap-1">
                <span>Ver Portafolio</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>

          <CardContent className="space-y-3.5">
            {/* Top sectors progress preview */}
            <div className="space-y-2">
              {(portfolio?.sectors ?? []).slice(0, 3).map((sec) => (
                <div key={sec.id} className="space-y-1">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium truncate max-w-[200px]">{sec.name}</span>
                    <span className="text-muted-foreground">
                      {sec.actualAllocationPct.toFixed(1)}% / {sec.targetAllocationPct.toFixed(0)}% target
                    </span>
                  </div>
                  <Progress value={Math.min(sec.actualAllocationPct, 100)} className="h-1.5" />
                </div>
              ))}
            </div>

            <div className="p-3 rounded-lg bg-muted/40 border text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                <span className="text-muted-foreground">
                  Consultá la <strong>Matriz de Tesis</strong> para saber dónde conviene colocar excedentes según riesgo y plazo.
                </span>
              </div>
              <Button size="sm" variant="outline" asChild className="h-7 text-xs shrink-0">
                <Link to="/app/investments">Ver Tesis</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2-COLUMN BOTTOM GRID: ACCOUNTS QUICK OVERVIEW & UPCOMING DEBTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Accounts & Wallets */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Landmark className="h-4 w-4 text-primary" /> Cuentas y Billeteras ({accounts.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Saldos disponibles en bancos, efectivo y brokers
              </CardDescription>
            </div>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="ghost" onClick={() => setAccountDialogOpen(true)} className="h-8 text-xs gap-1">
                <Plus className="h-3.5 w-3.5" /> Nueva
              </Button>
              <Button size="sm" variant="ghost" asChild className="h-8 text-xs">
                <Link to="/app/accounts" className="gap-1">
                  <span>Todas</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-2">
            {accounts.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">
                No tenés cuentas configuradas. Creá tu primera cuenta bancaria o billetera.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {accounts.slice(0, 6).map((acc) => (
                  <div
                    key={acc.id}
                    className="p-3 rounded-lg border bg-card/60 flex items-center justify-between gap-2 hover:bg-muted/40 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: acc.color || '#3B82F6' }}
                      />
                      <div>
                        <p className="font-semibold text-xs text-foreground truncate max-w-[120px]" title={acc.name}>
                          {acc.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{acc.type}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-xs text-foreground">
                        {acc.currency} ${acc.currentBalance.toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Attention & Upcoming Debts / Installments */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-primary" /> {t('dashboard.upcomingInstallmentsTitle')} / {t('dashboard.overdueDebtsTitle')}
              </CardTitle>
              <CardDescription className="text-xs">
                Cuotas de tarjetas y deudas con amigos en los próximos días
              </CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild className="h-8 text-xs">
              <Link to="/app/debts" className="gap-1">
                <span>Libreta de Deudas</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>

          <CardContent className="space-y-2">
            {attentionDebts.length === 0 && (upcomingInstallments?.content.length ?? 0) === 0 ? (
              <div className="text-center py-6 text-xs text-muted-foreground flex flex-col items-center gap-1.5">
                <ShieldCheck className="h-6 w-6 text-emerald-500" />
                <span>¡Todo al día! No tenés vencimientos pendientes en los próximos días.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Overdue alert rows */}
                {attentionDebts.map((debt) => (
                  <Link
                    key={debt.id}
                    to={`/app/debts/${debt.id}`}
                    className="flex items-center justify-between p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs hover:bg-red-500/15 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                      <span className="font-medium text-foreground truncate">{debt.description}</span>
                    </div>
                    <div className="text-right shrink-0 font-bold text-red-600">
                      <CurrencyAmount amount={debt.originalAmount} currency={debt.originalCurrency} />
                    </div>
                  </Link>
                ))}

                {/* Upcoming installment rows */}
                {(upcomingInstallments?.content ?? []).slice(0, 4).map((debt) => (
                  <Link
                    key={debt.id}
                    to={`/app/debts/${debt.id}`}
                    className="flex items-center justify-between p-2 rounded-lg border bg-card hover:bg-muted/40 transition-colors text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {debt.installmentNumber != null
                          ? `${debt.description} (Cuota ${debt.installmentNumber})`
                          : debt.description}
                      </p>
                      {debt.dueDate && (
                        <p className="text-[10px] text-muted-foreground">
                          Vence: {format(parseLocalDate(debt.dueDate), 'dd/MM/yyyy')}
                        </p>
                      )}
                    </div>
                    <CurrencyAmount
                      amount={debt.originalAmount}
                      currency={debt.originalCurrency}
                      className="font-bold text-foreground ml-2 shrink-0"
                    />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Action Modals */}
      <CreateMovementDialog
        open={movementDialogOpen}
        onOpenChange={setMovementDialogOpen}
      />

      <SplitExpenseDialog
        open={splitDialogOpen}
        onOpenChange={setSplitDialogOpen}
      />

      <CreateHoldingDialog
        open={holdingDialogOpen}
        onOpenChange={setHoldingDialogOpen}
      />

      <CreateAccountDialog
        open={accountDialogOpen}
        onOpenChange={setAccountDialogOpen}
      />
    </div>
  )
}
