import { useState } from 'react'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [price, setPrice] = useState<string>('')

  const updateMutation = useMutation({
    mutationFn: ({ id, price }: { id: string; price: number }) => updateHoldingPrice(id, price),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio-summary'] })
      queryClient.invalidateQueries({ queryKey: ['portfolio-holdings'] })
      queryClient.invalidateQueries({ queryKey: ['investment-sectors'] })
      toast({
        title: t('investments.price.success'),
        description: t('investments.price.successDescription'),
      })
      onOpenChange(false)
    },
    onError: () => {
      toast({
        title: t('common.error'),
        description: t('investments.price.error'),
        variant: 'destructive',
      })
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!holding) return
    const numPrice = parseFloat(price)
    if (isNaN(numPrice) || numPrice <= 0) {
      toast({
        title: t('investments.price.invalidPrice'),
        description: t('investments.price.invalidPriceDescription'),
        variant: 'destructive',
      })
      return
    }

    updateMutation.mutate({ id: holding.id, price: numPrice })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('investments.price.title', { ticker: holding?.ticker })}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3 py-2">
          <div className="text-xs text-muted-foreground">
            <span>{t('investments.price.averageBuyPrice')}</span>
            <span className="font-semibold text-foreground">
              {holding?.currency} ${holding?.averageBuyPrice.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">{t('investments.price.newPrice', { currency: holding?.currency })}</Label>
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
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? t('common.saving') : t('investments.price.updateButton')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
