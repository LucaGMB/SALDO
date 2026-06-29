import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { listCards, createCard, updateCard, deleteCard } from '@/api/cards'
import type { CardDto } from '@/types/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from '@/hooks/useToast'

interface CardFormState {
  name: string
  currentClosingDate: string
  currentDueDate: string
}

const EMPTY_FORM: CardFormState = { name: '', currentClosingDate: '', currentDueDate: '' }

export default function CardsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<CardDto | null>(null)
  const [form, setForm] = useState<CardFormState>(EMPTY_FORM)
  const [deleteTarget, setDeleteTarget] = useState<CardDto | null>(null)

  const { data: cards = [], isLoading } = useQuery({
    queryKey: ['cards'],
    queryFn: listCards,
  })

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['cards'] })

  const { mutate: save, isPending: isSaving } = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name,
        currentClosingDate: form.currentClosingDate || null,
        currentDueDate: form.currentDueDate || null,
      }
      return editing ? updateCard(editing.id, payload) : createCard(payload)
    },
    onSuccess: () => {
      toast({ title: editing ? t('cards.updateSuccess') : t('cards.createSuccess') })
      invalidate()
      setDialogOpen(false)
      setEditing(null)
      setForm(EMPTY_FORM)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: (id: number) => deleteCard(id),
    onSuccess: () => {
      toast({ title: t('cards.deleteSuccess') })
      invalidate()
      setDeleteTarget(null)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setDialogOpen(true)
  }

  function openEdit(card: CardDto) {
    setEditing(card)
    setForm({
      name: card.name,
      currentClosingDate: card.currentClosingDate ?? '',
      currentDueDate: card.currentDueDate ?? '',
    })
    setDialogOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-foreground">{t('cards.title')}</h2>
        <Button onClick={openCreate}>{t('cards.newCard')}</Button>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
      ) : cards.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            {t('cards.noCards')}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {cards.map((card) => (
            <Card key={card.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{card.name}</CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEdit(card)}>
                      {t('common.edit')}
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setDeleteTarget(card)}
                    >
                      {t('common.delete')}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">{t('cards.closingDate')}</p>
                  <p className="font-medium">
                    {card.currentClosingDate
                      ? new Date(card.currentClosingDate + 'T00:00:00').toLocaleDateString()
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('cards.dueDate')}</p>
                  <p className="font-medium">
                    {card.currentDueDate
                      ? new Date(card.currentDueDate + 'T00:00:00').toLocaleDateString()
                      : '—'}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(v) => { setDialogOpen(v); if (!v) { setEditing(null); setForm(EMPTY_FORM) } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? t('cards.editCard') : t('cards.newCard')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>{t('cards.name')}</Label>
              <Input
                placeholder={t('cards.namePlaceholder')}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('cards.closingDate')} ({t('common.optional')})</Label>
              <Input
                type="date"
                value={form.currentClosingDate}
                onChange={(e) => setForm((f) => ({ ...f, currentClosingDate: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>{t('cards.dueDate')} ({t('common.optional')})</Label>
              <Input
                type="date"
                value={form.currentDueDate}
                onChange={(e) => setForm((f) => ({ ...f, currentDueDate: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={() => save()} disabled={isSaving || !form.name.trim()}>
              {isSaving ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('cards.confirmDelete')}</AlertDialogTitle>
            <AlertDialogDescription>{t('cards.confirmDeleteMessage')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && remove(deleteTarget.id)}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? t('common.deleting') : t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
