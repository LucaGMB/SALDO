import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getPortfolioSummary,
  listTheses,
  deleteHolding,
  deleteSector,
  deleteThesis,
} from '@/api/investments'
import { MarketQuotesBar } from '@/components/market/MarketQuotesBar'
import { CreateHoldingDialog } from '@/pages/investments/CreateHoldingDialog'
import { CreateSectorDialog } from '@/pages/investments/CreateSectorDialog'
import { CreateThesisDialog } from '@/pages/investments/CreateThesisDialog'
import { UpdatePriceDialog } from '@/pages/investments/UpdatePriceDialog'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Plus,
  TrendingUp,
  TrendingDown,
  PieChart,
  Lightbulb,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Edit3,
  DollarSign,
  ShieldAlert,
  Clock,
  Layers,
  Sparkles,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react'
import { toast } from '@/hooks/useToast'
import type { PortfolioHoldingDto } from '@/types/api'

export default function InvestmentsPage() {
  const queryClient = useQueryClient()

  // Tabs: 'holdings' | 'radar' | 'theses'
  const [activeTab, setActiveTab] = useState<'holdings' | 'radar' | 'theses'>('holdings')

  // Modals state
  const [holdingDialogOpen, setHoldingDialogOpen] = useState(false)
  const [sectorDialogOpen, setSectorDialogOpen] = useState(false)
  const [thesisDialogOpen, setThesisDialogOpen] = useState(false)
  const [priceDialogOpen, setPriceDialogOpen] = useState(false)
  const [selectedHolding, setSelectedHolding] = useState<PortfolioHoldingDto | null>(null)

  // Pre-fill state when clicking "Invertir en esta tesis"
  const [prefillSectorId, setPrefillSectorId] = useState<string | undefined>()
  const [prefillThesisId, setPrefillThesisId] = useState<string | undefined>()
  const [prefillCurrency, setPrefillCurrency] = useState<string | undefined>()
  const [prefillAssetType, setPrefillAssetType] = useState<string | undefined>()

  // Filters for holdings
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<string>('ALL')

  // Filters for theses
  const [thesisRiskFilter, setThesisRiskFilter] = useState<string>('ALL')
  const [thesisCurrencyFilter, setThesisCurrencyFilter] = useState<string>('ALL')

  const { data: summary, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['portfolio-summary'],
    queryFn: getPortfolioSummary,
    refetchInterval: 1000 * 60 * 5,
  })

  const { data: theses = [], isLoading: isThesesLoading } = useQuery({
    queryKey: ['investment-theses'],
    queryFn: () => listTheses(),
  })

  // Delete mutations
  const deleteHoldingMutation = useMutation({
    mutationFn: deleteHolding,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-summary'] })
      queryClient.invalidateQueries({ queryKey: ['investment-sectors'] })
      toast({ title: 'Posición eliminada', description: 'El activo se quitó de tu cartera.' })
    },
  })

  const deleteSectorMutation = useMutation({
    mutationFn: deleteSector,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-summary'] })
      queryClient.invalidateQueries({ queryKey: ['investment-sectors'] })
      toast({ title: 'Sector eliminado' })
    },
  })

  const deleteThesisMutation = useMutation({
    mutationFn: deleteThesis,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['investment-theses'] })
      toast({ title: 'Tesis eliminada' })
    },
  })

  const holdings = summary?.holdings ?? []
  const sectors = summary?.sectors ?? []

  const filteredHoldings = holdings.filter(h => {
    if (selectedSectorFilter === 'ALL') return true
    return h.sectorId === selectedSectorFilter
  })

  const filteredTheses = theses.filter(t => {
    if (thesisRiskFilter !== 'ALL' && t.riskLevel !== thesisRiskFilter) return false
    if (thesisCurrencyFilter !== 'ALL' && t.currency !== thesisCurrencyFilter) return false
    return true
  })

  const pnlIsPositive = (summary?.unrealizedPnlUsd ?? 0) >= 0

  function handleInvestInThesis(t: typeof theses[0]) {
    setPrefillSectorId(t.sectorId ?? undefined)
    setPrefillThesisId(t.id)
    setPrefillCurrency(t.currency)
    setPrefillAssetType(t.assetType)
    setHoldingDialogOpen(true)
  }

  function handleOpenNewHolding() {
    setPrefillSectorId(undefined)
    setPrefillThesisId(undefined)
    setPrefillCurrency(undefined)
    setPrefillAssetType(undefined)
    setHoldingDialogOpen(true)
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" /> Inversiones y Radar de Sectores
          </h1>
          <p className="text-sm text-muted-foreground">
            Control de cartera, asignación de activos por sector y matriz de tesis ("dónde y por qué invertir").
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setSectorDialogOpen(true)} className="gap-1.5">
            <PieChart className="h-4 w-4" />
            <span>Nuevo Sector</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setThesisDialogOpen(true)} className="gap-1.5">
            <Lightbulb className="h-4 w-4 text-amber-500" />
            <span>Nueva Tesis</span>
          </Button>
          <Button size="sm" onClick={handleOpenNewHolding} className="gap-1.5">
            <Plus className="h-4 w-4" />
            <span>Nueva Posición</span>
          </Button>
        </div>
      </div>

      {/* Market Quotes Bar */}
      <MarketQuotesBar />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card/70 border-border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-medium uppercase tracking-wider">
              Valor Total Cartera
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              USD ${(summary?.totalValueUsd ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            ≈ ${(summary?.totalValueArs ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ARS
          </CardContent>
        </Card>

        <Card className="bg-card/70 border-border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-medium uppercase tracking-wider">
              Costo Invertido
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-foreground">
              USD ${(summary?.totalCostUsd ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            ≈ ${(summary?.totalCostArs ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ARS
          </CardContent>
        </Card>

        <Card className="bg-card/70 border-border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-medium uppercase tracking-wider">
              Rendimiento No Realizado
            </CardDescription>
            <CardTitle className={`text-2xl font-bold flex items-center gap-1 ${
              pnlIsPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
            }`}>
              {pnlIsPositive ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
              <span>{pnlIsPositive ? '+' : ''}{(summary?.unrealizedPnlPct ?? 0).toFixed(2)}%</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs font-medium">
            <span className={pnlIsPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
              {pnlIsPositive ? '+' : ''}USD ${(summary?.unrealizedPnlUsd ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </CardContent>
        </Card>

        <Card className="bg-card/70 border-border shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-medium uppercase tracking-wider">
              Diversificación
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {sectors.length} Sectores
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            {holdings.length} activos en cartera • {theses.length} oportunidades en radar
          </CardContent>
        </Card>
      </div>

      {/* Tabs navigation */}
      <div className="flex border-b border-border gap-2">
        <button
          onClick={() => setActiveTab('holdings')}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'holdings'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Mi Cartera ({holdings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('radar')}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'radar'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <PieChart className="h-4 w-4" />
          <span>Radar de Asignación ({sectors.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('theses')}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'theses'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Sparkles className="h-4 w-4 text-amber-500" />
          <span>¿Dónde y Por Qué Invertir? ({theses.length})</span>
        </button>
      </div>

      {/* TAB 1: HOLDINGS */}
      {activeTab === 'holdings' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">Filtrar por sector:</span>
              <Select value={selectedSectorFilter} onValueChange={setSelectedSectorFilter}>
                <SelectTrigger className="w-56 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos los sectores</SelectItem>
                  {sectors.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {filteredHoldings.length === 0 ? (
            <Card className="p-8 text-center border-dashed">
              <div className="flex flex-col items-center justify-center gap-3">
                <div className="p-3 rounded-full bg-primary/10 text-primary">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <h3 className="font-semibold text-lg">No hay posiciones registradas</h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  Empieza a registrar tus acciones, bonos, criptomonedas o fondos para hacer seguimiento de rendimientos y balances.
                </p>
                <Button onClick={handleOpenNewHolding} className="gap-2 mt-2">
                  <Plus className="h-4 w-4" />
                  Agregar mi primera inversión
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredHoldings.map((h) => {
                const isPos = h.unrealizedPnlAmount >= 0
                return (
                  <Card key={h.id} className="relative overflow-hidden hover:shadow-md transition-shadow">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-foreground">{h.ticker}</span>
                            <Badge variant="secondary" className="text-[10px] uppercase font-semibold">
                              {h.assetType}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground truncate max-w-[220px]" title={h.name}>
                            {h.name}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                          onClick={() => deleteHoldingMutation.mutate(h.id)}
                          title="Eliminar posición"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      {h.sectorName && (
                        <div className="pt-1">
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            {h.sectorName}
                          </Badge>
                        </div>
                      )}
                    </CardHeader>

                    <CardContent className="space-y-3 pt-1 text-sm">
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t text-xs">
                        <div>
                          <span className="text-muted-foreground block">Tenencia:</span>
                          <span className="font-semibold">{h.quantity} un.</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">Precio Compra:</span>
                          <span className="font-semibold">{h.currency} ${h.averageBuyPrice.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">Precio Actual:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold">{h.currency} ${h.currentPrice.toLocaleString()}</span>
                            <button
                              className="text-primary hover:text-primary/80 transition-colors"
                              onClick={() => {
                                setSelectedHolding(h)
                                setPriceDialogOpen(true)
                              }}
                              title="Editar cotización actual"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">Valor de Mercado:</span>
                          <span className="font-bold text-foreground">{h.currency} ${h.currentValue.toLocaleString()}</span>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-muted/40 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground font-medium">Ganancia / Pérdida:</span>
                        <div className={`font-bold flex items-center gap-1 ${
                          isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                        }`}>
                          <span>{isPos ? '+' : ''}{h.currency} ${h.unrealizedPnlAmount.toLocaleString()}</span>
                          <span>({isPos ? '+' : ''}{h.unrealizedPnlPct.toFixed(2)}%)</span>
                        </div>
                      </div>

                      {h.accountName && (
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <span>Custodia:</span>
                          <span className="font-medium text-foreground">{h.accountName}</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ASSET ALLOCATION RADAR */}
      {activeTab === 'radar' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <PieChart className="h-4 w-4 text-primary" /> Asignación Objetivo (% Target) vs Realidad (% Actual)
              </h3>
              <p className="text-xs text-muted-foreground">
                Te ayuda a mantener el balance correcto de tu patrimonio e indica qué sectores están sub-ponderados para orientar nuevas inversiones.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setSectorDialogOpen(true)} className="gap-1.5 shrink-0">
              <Plus className="h-3.5 w-3.5" />
              Nuevo Sector
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sectors.map((s) => {
              const diff = s.actualAllocationPct - s.targetAllocationPct
              const isUnderweight = diff < -2
              const isOverweight = diff > 2

              return (
                <Card key={s.id} className="relative overflow-hidden">
                  <div
                    className="absolute top-0 left-0 bottom-0 w-1.5"
                    style={{ backgroundColor: s.color || '#3B82F6' }}
                  />
                  <CardHeader className="pb-2 pl-6">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base font-bold flex items-center gap-2">
                          <span>{s.name}</span>
                        </CardTitle>
                        {s.description && (
                          <CardDescription className="text-xs mt-1">
                            {s.description}
                          </CardDescription>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                        onClick={() => deleteSectorMutation.mutate(s.id)}
                        title="Eliminar sector"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3.5 pl-6">
                    {/* Allocation Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs font-semibold">
                        <span>Asignación Real: {s.actualAllocationPct.toFixed(1)}%</span>
                        <span className="text-muted-foreground">Objetivo: {s.targetAllocationPct.toFixed(1)}%</span>
                      </div>
                      <Progress
                        value={Math.min(s.actualAllocationPct, 100)}
                        className="h-2"
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t">
                      <div>
                        <span className="text-muted-foreground block text-[11px]">Valor invertido:</span>
                        <span className="font-bold text-foreground">
                          USD ${(s.totalValueUsd ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>

                      <div>
                        {isUnderweight ? (
                          <Badge variant="outline" className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 gap-1 text-[11px]">
                            <ArrowDownRight className="h-3 w-3" /> Sub-ponderado ({diff.toFixed(1)}%) • Recomendado aportar
                          </Badge>
                        ) : isOverweight ? (
                          <Badge variant="outline" className="border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-300 gap-1 text-[11px]">
                            <ArrowUpRight className="h-3 w-3" /> Sobre-ponderado (+{diff.toFixed(1)}%)
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 gap-1 text-[11px]">
                            <CheckCircle className="h-3 w-3" /> En balance objetivo
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* TAB 3: THESIS & OPPORTUNITY MATRIX */}
      {activeTab === 'theses' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" /> Matriz Comparativa "¿Dónde y Por Qué Invertir?"
              </h3>
              <p className="text-xs text-muted-foreground">
                Tesis fundamentales preparadas para evaluar alternativas según liquidez, tasa esperada, riesgo y cobertura ante devaluación.
              </p>
            </div>
            <Button size="sm" onClick={() => setThesisDialogOpen(true)} className="gap-1.5 shrink-0">
              <Plus className="h-3.5 w-3.5" />
              Nueva Tesis
            </Button>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">Riesgo:</span>
              <Select value={thesisRiskFilter} onValueChange={setThesisRiskFilter}>
                <SelectTrigger className="w-36 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos los riesgos</SelectItem>
                  <SelectItem value="LOW">Bajo</SelectItem>
                  <SelectItem value="MEDIUM">Medio</SelectItem>
                  <SelectItem value="HIGH">Alto</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">Moneda:</span>
              <Select value={thesisCurrencyFilter} onValueChange={setThesisCurrencyFilter}>
                <SelectTrigger className="w-32 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="ARS">ARS</SelectItem>
                  <SelectItem value="USDT">USDT</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Theses Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTheses.map((t) => (
              <Card key={t.id} className="relative flex flex-col justify-between hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <Badge variant="secondary" className="text-[10px] font-semibold">
                          {t.assetType}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {t.currency}
                        </Badge>
                        {t.sectorName && (
                          <Badge variant="outline" className="text-[10px] text-primary">
                            {t.sectorName}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-lg font-bold">{t.title}</CardTitle>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                      onClick={() => deleteThesisMutation.mutate(t.id)}
                      title="Eliminar tesis"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  {/* Metrics Badges */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
                    {t.expectedReturnRate && (
                      <div className="px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold">
                        Rendimiento: {t.expectedReturnRate}% {t.returnRateType}
                      </div>
                    )}

                    <div className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                      t.riskLevel === 'LOW'
                        ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                        : t.riskLevel === 'MEDIUM'
                        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : 'bg-red-500/10 text-red-700 dark:text-red-300'
                    }`}>
                      Riesgo {t.riskLevel === 'LOW' ? 'Bajo' : t.riskLevel === 'MEDIUM' ? 'Medio' : 'Alto'}
                    </div>

                    {t.currencyHedge && t.currencyHedge !== 'NONE' && (
                      <div className="px-2.5 py-1 rounded-md bg-purple-500/10 text-purple-700 dark:text-purple-300 text-xs font-medium">
                        Cobertura: {t.currencyHedge.replace('_', ' ')}
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs pt-1 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="p-3 rounded-lg bg-muted/40 border">
                      <span className="font-semibold text-foreground block mb-1 text-xs">
                        ¿Por qué conviene invertir?
                      </span>
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                        {t.thesisSummary}
                      </p>
                    </div>

                    {t.pros && (
                      <div className="p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                        <span className="font-semibold block mb-0.5">Puntos a favor / Fortalezas:</span>
                        <p className="whitespace-pre-line leading-relaxed">{t.pros}</p>
                      </div>
                    )}

                    {t.risksAndCons && (
                      <div className="p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/20 text-amber-800 dark:text-amber-300">
                        <span className="font-semibold block mb-0.5">Riesgos a monitorear:</span>
                        <p className="whitespace-pre-line leading-relaxed">{t.risksAndCons}</p>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t flex items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> Mínimo: {t.recommendedMinHorizonMonths} meses
                    </span>
                    <Button
                      size="sm"
                      className="gap-1.5 h-8 text-xs font-semibold"
                      onClick={() => handleInvestInThesis(t)}
                    >
                      <Plus className="h-3.5 w-3.5" /> Invertir en esta tesis
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <CreateHoldingDialog
        open={holdingDialogOpen}
        onOpenChange={setHoldingDialogOpen}
        initialSectorId={prefillSectorId}
        initialThesisId={prefillThesisId}
        initialCurrency={prefillCurrency}
        initialAssetType={prefillAssetType}
      />

      <CreateSectorDialog
        open={sectorDialogOpen}
        onOpenChange={setSectorDialogOpen}
      />

      <CreateThesisDialog
        open={thesisDialogOpen}
        onOpenChange={setThesisDialogOpen}
      />

      <UpdatePriceDialog
        holding={selectedHolding}
        open={priceDialogOpen}
        onOpenChange={setPriceDialogOpen}
      />
    </div>
  )
}
