import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from '@/hooks/useToast'
import { listDebts, compensateDebts } from '@/api/debts'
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
import { ArrowLeftRight, CheckCircle2 } from 'lucide-react'

interface CompensateDebtsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CompensateDebtsDialog({ open, onOpenChange }: CompensateDebtsDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [debtId1, setDebtId1] = useState('')
  const [debtId2, setDebtId2] = useState('')
  const [amount, setAmount] = useState<number>(0)

  const { data: debtsResponse } = useQuery({
    queryKey: ['debts', 'active-for-compensation'],
    queryFn: () => listDebts({ size: 100, showArchived: false }),
    enabled: open,
  })

  const debts = debtsResponse?.content || []

  const selectedDebt1 = debts.find(d => d.id === debtId1)
  const selectedDebt2 = debts.find(d => d.id === debtId2)

  const mutation = useMutation({
    mutationFn: compensateDebts,
    onSuccess: (res) => {
      toast({
        title: t('common.success', 'Éxito'),
        description: res.message,
      })
      queryClient.invalidateQueries({ queryKey: ['debts'] })
      queryClient.invalidateQueries({ queryKey: ['debtStats'] })
      onOpenChange(false)
      setDebtId1('')
      setDebtId2('')
      setAmount(0)
    },
    onError: (err: any) => {
      const msg = err.response?.data?.message || err.message || 'Error al compensar deudas'
      toast({
        title: t('common.error', 'Error'),
        description: msg,
        variant: 'destructive',
      })
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!debtId1 || !debtId2) {
      toast({ title: 'Error', description: 'Selecciona las dos deudas a compensar', variant: 'destructive' })
      return
    }
    if (debtId1 === debtId2) {
      toast({ title: 'Error', description: 'Las deudas seleccionadas deben ser distintas', variant: 'destructive' })
      return
    }
    if (amount <= 0) {
      toast({ title: 'Error', description: 'Ingresa un monto válido a compensar', variant: 'destructive' })
      return
    }

    mutation.mutate({ debtId1, debtId2, amount })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-xl">Compensar Deudas Cruzadas</DialogTitle>
              <p className="text-xs text-muted-foreground">
                Cruza dos deudas existentes saldando el monto acordado sin mover dinero externo.
              </p>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="debt1-select">Primera Deuda (a saldar parcialmente o total):</Label>
            <Select value={debtId1} onValueChange={setDebtId1}>
              <SelectTrigger id="debt1-select">
                <SelectValue placeholder="Seleccionar deuda..." />
              </SelectTrigger>
              <SelectContent>
                {debts.map(d => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.description || 'Sin descripción'} — ${d.originalAmount} {d.originalCurrency} ({d.creditorName} ➔ {d.debtorName})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="debt2-select">Segunda Deuda (contraparte de la compensación):</Label>
            <Select value={debtId2} onValueChange={setDebtId2}>
              <SelectTrigger id="debt2-select">
                <SelectValue placeholder="Seleccionar deuda..." />
              </SelectTrigger>
              <SelectContent>
                {debts.filter(d => d.id !== debtId1).map(d => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.description || 'Sin descripción'} — ${d.originalAmount} {d.originalCurrency} ({d.creditorName} ➔ {d.debtorName})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="comp-amount">Monto a Compensar</Label>
            <Input
              id="comp-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount || ''}
              onChange={e => setAmount(parseFloat(e.target.value) || 0)}
              required
            />
          </div>

          {selectedDebt1 && selectedDebt2 && (
            <div className="p-3 rounded-lg border bg-muted/30 text-xs space-y-1.5 text-muted-foreground">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Resumen de compensación:
              </div>
              <p>
                Se registrará un pago por <strong>${amount}</strong> en ambas deudas, reduciendo el saldo de ambas de manera recíproca.
              </p>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || !debtId1 || !debtId2 || amount <= 0}
            >
              {mutation.isPending ? 'Compensando...' : 'Confirmar Compensación'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
