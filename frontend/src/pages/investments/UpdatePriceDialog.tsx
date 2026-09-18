import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateHoldingPrice } from '@/api/investments'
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
import { toast } from '@/hooks/useToast'
import type { PortfolioHoldingDto } from '@/types/api'

interface UpdatePriceDialogProps {
  holding: PortfolioHoldingDto | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function UpdatePriceDialog({ holding, open, onOpenChange }: UpdatePriceDialogProps) {
  const queryClient = useQueryClient()
  const [price, setPrice] = useState<string>('')

  const updateMutation = useMutation({
    mutationFn: ({ id, price }: { id: string; price: number }) => updateHoldingPrice(id, price),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-summary'] })
      queryClient.invalidateQueries({ queryKey: ['portfolio-holdings'] })
      queryClient.invalidateQueries({ queryKey: ['investment-sectors'] })
      toast({ title: 'Cotización actualizada', description: 'El valor actual de la posición ha sido recalculado.' })
      onOpenChange(false)
    },
    onError: () => {
      toast({ title: 'Error', description: 'No se pudo actualizar el precio.', variant: 'destructive' })
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!holding) return
    const numPrice = parseFloat(price)
    if (isNaN(numPrice) || numPrice <= 0) {
      toast({ title: 'Precio inválido', description: 'Ingresa un número mayor a 0.', variant: 'destructive' })
      return
    }

    updateMutation.mutate({ id: holding.id, price: numPrice })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Actualizar Cotización de {holding?.ticker}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 py-2">
          <div className="text-xs text-muted-foreground">
            <span>Precio promedio de compra: </span>
            <span className="font-semibold text-foreground">
              {holding?.currency} ${holding?.averageBuyPrice.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Nuevo Precio Unitario Actual ({holding?.currency}) *</Label>
            <Input
              type="number"
              step="any"
              min="0.0001"
              placeholder={holding?.currentPrice.toString()}
              value={price}
              onChange={e => setPrice(e.target.value)}
              required
              autoFocus
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Guardando...' : 'Actualizar Precio'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
