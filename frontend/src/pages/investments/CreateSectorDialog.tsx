import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createSector } from '@/api/investments'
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

interface CreateSectorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const PRESET_COLORS = [
  '#3B82F6', // Blue
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#EF4444', // Red
  '#6366F1', // Indigo
]

export function CreateSectorDialog({ open, onOpenChange }: CreateSectorDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [targetAllocationPct, setTargetAllocationPct] = useState('20')
  const [color, setColor] = useState('#3B82F6')

  const createMutation = useMutation({
    mutationFn: createSector,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['investment-sectors'] })
      queryClient.invalidateQueries({ queryKey: ['portfolio-summary'] })
      toast({
        title: t('investments.sector.createSuccess'),
        description: t('investments.sector.createSuccessDescription'),
      })
      onOpenChange(false)
      setName('')
      setDescription('')
      setTargetAllocationPct('20')
    },
    onError: () => {
      toast({
        title: t('common.error'),
        description: t('investments.sector.createError'),
        variant: 'destructive',
      })
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const target = parseFloat(targetAllocationPct)
    if (!name.trim() || isNaN(target) || target < 0 || target > 100) {
      toast({
        title: t('investments.sector.invalidForm'),
        description: t('investments.sector.invalidFormDescription'),
        variant: 'destructive',
      })
      return
    }

    createMutation.mutate({
      name: name.trim(),
      description: description.trim() || undefined,
      targetAllocationPct: target,
      color,
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('investments.sector.title')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1">
            <Label className="text-xs">{t('investments.sector.name')}</Label>
            <Input
              placeholder={t('investments.sector.namePlaceholder')}
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs">{t('investments.sector.description')}</Label>
            <Input
              placeholder={t('investments.sector.descriptionPlaceholder')}
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs">{t('investments.sector.target')}</Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={targetAllocationPct}
                onChange={e => setTargetAllocationPct(e.target.value)}
                required
              />
              <span className="text-sm font-semibold text-muted-foreground">%</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('investments.sector.color')}</Label>
            <div className="flex items-center gap-2">
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    color === c ? 'scale-110 border-foreground shadow-sm' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={t('investments.sector.colorLabel', { color: c })}
                />
              ))}
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? t('common.saving') : t('investments.sector.createButton')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
