import { useState } from 'react'
import { useTranslation } from 'react-i18next'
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

const ASSET_TYPES = ['STOCK', 'BOND', 'CRYPTO', 'MONEY_MARKET', 'FIXED_TERM', 'REAL_ESTATE', 'OTHER'] as const
const RETURN_RATE_TYPES = ['TNA', 'TEA', 'TIR_PROYECTADA', 'HISTORICAL_CAGR', 'DIVIDEND_YIELD'] as const
const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH'] as const
const LIQUIDITY_HORIZONS = ['IMMEDIATE', 'T_PLUS_1', 'DAYS_30', 'MONTHS_6', 'YEAR_1_PLUS'] as const
const CURRENCY_HEDGES = ['USD_CCL_MEP', 'USD_OFFICIAL', 'CER_INFLATION', 'CRYPTO', 'NONE'] as const

interface CreateThesisDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialSectorId?: string
}

export function CreateThesisDialog({ open, onOpenChange, initialSectorId }: CreateThesisDialogProps) {
  const { t } = useTranslation()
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
      toast({
        title: t('investments.thesis.createSuccess'),
        description: t('investments.thesis.createSuccessDescription'),
      })
      onOpenChange(false)
      resetForm()
    },
    onError: () => {
      toast({
        title: t('common.error'),
        description: t('investments.thesis.createError'),
        variant: 'destructive',
      })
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
      toast({
        title: t('investments.thesis.requiredFields'),
        description: t('investments.thesis.requiredFieldsDescription'),
        variant: 'destructive',
      })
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
          <DialogTitle>{t('investments.thesis.title')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 py-1">
          <div className="space-y-1">
            <Label className="text-xs">{t('investments.thesis.titleLabel')}</Label>
            <Input
              placeholder={t('investments.thesis.titlePlaceholder')}
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">{t('investments.thesis.sector')}</Label>
              <Select value={sectorId} onValueChange={setSectorId}>
                <SelectTrigger>
                  <SelectValue placeholder={t('investments.thesis.sectorPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('investments.thesis.noSector')}</SelectItem>
                  {sectors.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">{t('investments.thesis.assetType')}</Label>
              <Select value={assetType} onValueChange={setAssetType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSET_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(`investments.assetTypes.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">{t('investments.thesis.currency')}</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">{t('investments.holding.currencyUsd')}</SelectItem>
                  <SelectItem value="ARS">{t('investments.holding.currencyArs')}</SelectItem>
                  <SelectItem value="USDT">{t('investments.holding.currencyUsdt')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">{t('investments.thesis.expectedReturn')}</Label>
              <Input
                type="number"
                step="0.1"
                placeholder="10.5"
                value={expectedReturnRate}
                onChange={e => setExpectedReturnRate(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">{t('investments.thesis.returnRateType')}</Label>
              <Select value={returnRateType} onValueChange={setReturnRateType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RETURN_RATE_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(`investments.returnRateTypes.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">{t('investments.thesis.riskLevel')}</Label>
              <Select value={riskLevel} onValueChange={setRiskLevel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RISK_LEVELS.map((level) => (
                    <SelectItem key={level} value={level}>
                      {t(`investments.riskLevels.${level}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">{t('investments.thesis.liquidityHorizon')}</Label>
              <Select value={liquidityHorizon} onValueChange={setLiquidityHorizon}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LIQUIDITY_HORIZONS.map((horizon) => (
                    <SelectItem key={horizon} value={horizon}>
                      {t(`investments.liquidityHorizons.${horizon}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">{t('investments.thesis.currencyHedge')}</Label>
              <Select value={currencyHedge} onValueChange={setCurrencyHedge}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_HEDGES.map((hedge) => (
                    <SelectItem key={hedge} value={hedge}>
                      {t(`investments.currencyHedges.${hedge}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">{t('investments.thesis.summary')}</Label>
            <Textarea
              rows={3}
              placeholder={t('investments.thesis.summaryPlaceholder')}
              value={thesisSummary}
              onChange={e => setThesisSummary(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{t('investments.thesis.pros')}</Label>
              <Textarea
                rows={2}
                placeholder={t('investments.thesis.prosPlaceholder')}
                value={pros}
                onChange={e => setPros(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-amber-600 dark:text-amber-400 font-semibold">{t('investments.thesis.risks')}</Label>
              <Textarea
                rows={2}
                placeholder={t('investments.thesis.risksPlaceholder')}
                value={risksAndCons}
                onChange={e => setRisksAndCons(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? t('common.saving') : t('investments.thesis.saveButton')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
