import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createThesis, listSectors } from '@/api/investments'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from '@/hooks/useToast'
import type { CreateInvestmentThesisPayload } from '@/types/api'

interface CreateThesisDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialSectorId?: string
}

export function CreateThesisDialog({ open, onOpenChange, initialSectorId }: CreateThesisDialogProps) {
  const queryClient = useQueryClient()

  const [title, setTitle] = useState('')
  const [sectorId, setSectorId] = useState<string>(initialSectorId || 'none')
  const [assetType, setAssetType] = useState('STOCK')
  const [currency, setCurrency] = useState('USD')
  const [expectedReturnRate, setExpectedReturnRate] = useState('10')
  const [returnRateType, setReturnRateType] = useState('HISTORICAL_CAGR')
  const [riskLevel, setRiskLevel] = useState('MEDIUM')
  const [liquidityHorizon, setLiquidityHorizon] = useState('YEAR_1_PLUS')
  const [currencyHedge, setCurrencyHedge] = useState('USD_CCL_MEP')
  const [thesisSummary, setThesisSummary] = useState('')
  const [pros, setPros] = useState('')
  const [risksAndCons, setRisksAndCons] = useState('')
  const [recommendedMinHorizonMonths, setRecommendedMinHorizonMonths] = useState('12')

  const { data: sectors = [] } = useQuery({
    queryKey: ['investment-sectors'],
    queryFn: listSectors,
  })

  const createMutation = useMutation({
    mutationFn: createThesis,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['investment-theses'] })
      toast({ title: 'Tesis agregada', description: 'La oportunidad de inversión fue registrada en tu matriz.' })
      onOpenChange(false)
      resetForm()
    },
    onError: () => {
      toast({ title: 'Error', description: 'No se pudo guardar la tesis de inversión.', variant: 'destructive' })
    },
  })

  function resetForm() {
    setTitle('')
    setSectorId('none')
    setAssetType('STOCK')
    setCurrency('USD')
    setExpectedReturnRate('10')
    setReturnRateType('HISTORICAL_CAGR')
    setRiskLevel('MEDIUM')
    setLiquidityHorizon('YEAR_1_PLUS')
    setCurrencyHedge('USD_CCL_MEP')
    setThesisSummary('')
    setPros('')
    setRisksAndCons('')
    setRecommendedMinHorizonMonths('12')
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!title.trim() || !thesisSummary.trim()) {
      toast({ title: 'Campos requeridos', description: 'Completa el título y la justificación de la tesis.', variant: 'destructive' })
      return
    }

    const payload: CreateInvestmentThesisPayload = {
      title: title.trim(),
      sectorId: sectorId !== 'none' ? sectorId : undefined,
      assetType,
      currency,
      expectedReturnRate: expectedReturnRate ? parseFloat(expectedReturnRate) : undefined,
      returnRateType,
      riskLevel,
      liquidityHorizon,
      currencyHedge: currencyHedge !== 'NONE' ? currencyHedge : undefined,
      thesisSummary: thesisSummary.trim(),
      pros: pros.trim() || undefined,
      risksAndCons: risksAndCons.trim() || undefined,
      recommendedMinHorizonMonths: recommendedMinHorizonMonths ? parseInt(recommendedMinHorizonMonths) : 12,
      status: 'ACTIVE',
    }

    createMutation.mutate(payload)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nueva Tesis de Inversión ("¿Dónde y Por Qué?")</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 py-1">
          <div className="space-y-1">
            <Label className="text-xs">Título de la Tesis u Oportunidad *</Label>
            <Input
              placeholder="Ej: CEDEAR Google / Microsoft por liderazgo en Inteligencia Artificial"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Sector Vinculado</Label>
              <Select value={sectorId} onValueChange={setSectorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar sector" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin sector asignado</SelectItem>
                  {sectors.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Tipo de Activo *</Label>
              <Select value={assetType} onValueChange={setAssetType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STOCK">Acción / CEDEAR / ETF</SelectItem>
                  <SelectItem value="BOND">Bono / ON en USD</SelectItem>
                  <SelectItem value="CRYPTO">Cripto / Stablecoin</SelectItem>
                  <SelectItem value="MONEY_MARKET">Money Market / Billetera</SelectItem>
                  <SelectItem value="FIXED_TERM">Plazo Fijo / Tasa Fija</SelectItem>
                  <SelectItem value="REAL_ESTATE">Inmobiliario / REIT</SelectItem>
                  <SelectItem value="OTHER">Otro</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Moneda *</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD (Dólares)</SelectItem>
                  <SelectItem value="ARS">ARS (Pesos)</SelectItem>
                  <SelectItem value="USDT">USDT (Tether)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Rendimiento Estimado (%)</Label>
              <Input
                type="number"
                step="0.1"
                placeholder="10.5"
                value={expectedReturnRate}
                onChange={e => setExpectedReturnRate(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Tipo de Tasa</Label>
              <Select value={returnRateType} onValueChange={setReturnRateType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TNA">TNA (Nominal Anual)</SelectItem>
                  <SelectItem value="TEA">TEA (Efectiva Anual)</SelectItem>
                  <SelectItem value="TIR_PROYECTADA">TIR Proyectada</SelectItem>
                  <SelectItem value="HISTORICAL_CAGR">CAGR Histórico</SelectItem>
                  <SelectItem value="DIVIDEND_YIELD">Dividend Yield</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Nivel de Riesgo *</Label>
              <Select value={riskLevel} onValueChange={setRiskLevel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Bajo (Capital seguro)</SelectItem>
                  <SelectItem value="MEDIUM">Medio (Volatilidad moderada)</SelectItem>
                  <SelectItem value="HIGH">Alto (Crecimiento agresivo)</SelectItem>
                  <SelectItem value="VERY_HIGH">Muy Alto (Especulativo)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Horizonte de Liquidez *</Label>
              <Select value={liquidityHorizon} onValueChange={setLiquidityHorizon}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IMMEDIATE">Inmediato (24/7)</SelectItem>
                  <SelectItem value="T_PLUS_1">T+1 (24 horas hábiles)</SelectItem>
                  <SelectItem value="DAYS_30">Corto Plazo (~30 días)</SelectItem>
                  <SelectItem value="MONTHS_6">Mediano Plazo (6 meses)</SelectItem>
                  <SelectItem value="YEAR_1_PLUS">Largo Plazo (+1 año)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Cobertura Cambiaria</Label>
              <Select value={currencyHedge} onValueChange={setCurrencyHedge}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD_CCL_MEP">Dólar CCL / Libre</SelectItem>
                  <SelectItem value="USD_OFFICIAL">Dólar Oficial (Hard Dollar)</SelectItem>
                  <SelectItem value="CER_INFLATION">Inflación CER / UVA</SelectItem>
                  <SelectItem value="CRYPTO">Cripto Nativo</SelectItem>
                  <SelectItem value="NONE">Sin cobertura (Pesos directos)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">¿Por qué conviene invertir? (Justificación / Tesis) *</Label>
            <Textarea
              rows={3}
              placeholder="Explica el contexto macro, fundamentos de la empresa, ventajas competitivas o catalizadores de rentabilidad..."
              value={thesisSummary}
              onChange={e => setThesisSummary(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">Pros / Fortalezas (un punto por línea)</Label>
              <Textarea
                rows={2}
                placeholder="• Cobertura ante devaluación&#10;• Pago semestral de cupones"
                value={pros}
                onChange={e => setPros(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-amber-600 dark:text-amber-400 font-semibold">Riesgos / Contras a monitorear</Label>
              <Textarea
                rows={2}
                placeholder="• Volatilidad a corto plazo&#10;• Sensible a tasas de la Fed"
                value={risksAndCons}
                onChange={e => setRisksAndCons(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Guardando...' : 'Guardar Tesis'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
