import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createHolding, listSectors, listTheses } from '@/api/investments'
import { listAccounts } from '@/api/accounts'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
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
import type { CreatePortfolioHoldingPayload } from '@/types/api'

interface CreateHoldingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialSectorId?: string
  initialThesisId?: string
  initialTicker?: string
  initialName?: string
  initialCurrency?: string
  initialAssetType?: string
}

export function CreateHoldingDialog({
  open,
  onOpenChange,
  initialSectorId,
  initialThesisId,
  initialTicker,
  initialName,
  initialCurrency,
  initialAssetType,
}: CreateHoldingDialogProps) {
  const queryClient = useQueryClient()

  const [ticker, setTicker] = useState('')
  const [name, setName] = useState('')
  const [sectorId, setSectorId] = useState<string>('none')
  const [thesisId, setThesisId] = useState<string>('none')
  const [accountId, setAccountId] = useState<string>('none')
  const [assetType, setAssetType] = useState('STOCK')
  const [currency, setCurrency] = useState('USD')
  const [quantity, setQuantity] = useState<string>('1')
  const [averageBuyPrice, setAverageBuyPrice] = useState<string>('')
  const [currentPrice, setCurrentPrice] = useState<string>('')
  const [notes, setNotes] = useState('')
  const [deductFromAccount, setDeductFromAccount] = useState(false)

  const { data: sectors = [] } = useQuery({
    queryKey: ['investment-sectors'],
    queryFn: listSectors,
  })

  const { data: theses = [] } = useQuery({
    queryKey: ['investment-theses'],
    queryFn: () => listTheses(),
  })

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts', false],
    queryFn: () => listAccounts(false),
  })

  useEffect(() => {
    if (open) {
      if (initialSectorId) setSectorId(initialSectorId)
      if (initialThesisId) setThesisId(initialThesisId)
      if (initialTicker) setTicker(initialTicker)
      if (initialName) setName(initialName)
      if (initialCurrency) setCurrency(initialCurrency)
      if (initialAssetType) setAssetType(initialAssetType)
    }
  }, [open, initialSectorId, initialThesisId, initialTicker, initialName, initialCurrency, initialAssetType])

  const createMutation = useMutation({
    mutationFn: createHolding,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-summary'] })
      queryClient.invalidateQueries({ queryKey: ['portfolio-holdings'] })
      queryClient.invalidateQueries({ queryKey: ['investment-sectors'] })
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      queryClient.invalidateQueries({ queryKey: ['movements'] })
      toast({ title: 'Posición creada', description: 'El activo se agregó a tu portafolio exitosamente.' })
      onOpenChange(false)
      resetForm()
    },
    onError: () => {
      toast({ title: 'Error', description: 'No se pudo registrar la posición.', variant: 'destructive' })
    },
  })

  function resetForm() {
    setTicker('')
    setName('')
    setSectorId('none')
    setThesisId('none')
    setAccountId('none')
    setAssetType('STOCK')
    setCurrency('USD')
    setQuantity('1')
    setAverageBuyPrice('')
    setCurrentPrice('')
    setNotes('')
    setDeductFromAccount(false)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const qty = parseFloat(quantity)
    const buyPrice = parseFloat(averageBuyPrice)
    const curPrice = currentPrice ? parseFloat(currentPrice) : buyPrice

    if (!ticker.trim() || !name.trim() || isNaN(qty) || qty <= 0 || isNaN(buyPrice) || buyPrice <= 0) {
      toast({ title: 'Formulario incompleto', description: 'Verifica los montos y datos ingresados.', variant: 'destructive' })
      return
    }

    const payload: CreatePortfolioHoldingPayload = {
      ticker: ticker.trim().toUpperCase(),
      name: name.trim(),
      assetType,
      currency,
      quantity: qty,
      averageBuyPrice: buyPrice,
      currentPrice: curPrice,
      sectorId: sectorId !== 'none' ? sectorId : undefined,
      thesisId: thesisId !== 'none' ? thesisId : undefined,
      accountId: accountId !== 'none' ? accountId : undefined,
      notes: notes.trim() || undefined,
      deductFromAccountBalance: deductFromAccount && accountId !== 'none',
    }

    createMutation.mutate(payload)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Nueva Posición de Inversión</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 py-1">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Ticker / Símbolo *</Label>
              <Input
                placeholder="Ej: SPY, AAPL, BTC, AL30"
                value={ticker}
                onChange={e => setTicker(e.target.value.toUpperCase())}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tipo de Activo *</Label>
              <Select value={assetType} onValueChange={setAssetType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STOCK">Acción / CEDEAR / ETF</SelectItem>
                  <SelectItem value="BOND">Bono / ON</SelectItem>
                  <SelectItem value="CRYPTO">Criptomoneda / Stablecoin</SelectItem>
                  <SelectItem value="MONEY_MARKET">Fondo Común Money Market</SelectItem>
                  <SelectItem value="FIXED_TERM">Plazo Fijo</SelectItem>
                  <SelectItem value="OTHER">Otro activo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Nombre descriptivo *</Label>
            <Input
              placeholder="Ej: CEDEAR SPDR S&P 500 ETF"
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Sector / Radar</Label>
              <Select value={sectorId} onValueChange={setSectorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar sector" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin sector asignado</SelectItem>
                  {sectors.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name} ({s.targetAllocationPct}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Cantidad *</Label>
              <Input
                type="number"
                step="any"
                min="0.00000001"
                placeholder="1"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Precio Compra *</Label>
              <Input
                type="number"
                step="any"
                min="0.0001"
                placeholder="0.00"
                value={averageBuyPrice}
                onChange={e => {
                  setAverageBuyPrice(e.target.value)
                  if (!currentPrice) setCurrentPrice(e.target.value)
                }}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Precio Actual</Label>
              <Input
                type="number"
                step="any"
                min="0.0001"
                placeholder={averageBuyPrice || '0.00'}
                value={currentPrice}
                onChange={e => setCurrentPrice(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Cuenta / Custodia</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar cuenta" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin cuenta asignada</SelectItem>
                  {accounts.map(a => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} ({a.currency} ${a.currentBalance})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Tesis vinculada (opcional)</Label>
              <Select value={thesisId} onValueChange={setThesisId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar tesis" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin tesis asociada</SelectItem>
                  {theses.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {accountId !== 'none' && (
            <div className="p-3 rounded-lg border bg-muted/30">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductFromAccount}
                  onChange={e => setDeductFromAccount(e.target.checked)}
                  className="rounded"
                />
                <span>Descontar costo de compra ({currency} ${(parseFloat(quantity || '0') * parseFloat(averageBuyPrice || '0')).toFixed(2)}) del saldo de la cuenta</span>
              </label>
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-xs">Notas / Estrategia</Label>
            <Input
              placeholder="Ej: Compra mensual periódica para jubilación..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Guardando...' : 'Agregar Posición'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
