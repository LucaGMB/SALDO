import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { updateDebt } from '@/api/debts'
import { toast } from '@/hooks/useToast'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { InstallmentSummaryDto, DebtStatus } from '@/types/api'

const EDITABLE_STATUSES: DebtStatus[] = ['FUTURA', 'ACTIVA', 'PARCIALMENTE_PAGADA', 'VENCIDA']

function createSchema(t: (key: string) => string) {
  return z.object({
    description: z.string().min(1, t('validation.required')).max(500),
    amount: z.number({ message: t('validation.enterAmount') }).positive(t('validation.positiveAmount')),
    closingDate: z.string().optional(),
    dueDate: z.string().optional(),
  })
}

type FormValues = z.infer<ReturnType<typeof createSchema>>

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  installment: InstallmentSummaryDto
  parentDescription: string
  parentDebtId: string
}

export function EditInstallmentDialog({ open, onOpenChange, installment, parentDescription, parentDebtId }: Props) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const canEdit = EDITABLE_STATUSES.includes(installment.status)

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      description: parentDescription,
      amount: installment.amount,
      closingDate: installment.closingDate ?? '',
      dueDate: installment.dueDate ?? '',
    },
  })

  useEffect(() => {
    if (open) {
      form.reset({
        description: parentDescription,
        amount: installment.amount,
        closingDate: installment.closingDate ?? '',
        dueDate: installment.dueDate ?? '',
      })
    }
  }, [open, installment, parentDescription, form])

  const { mutate, isPending } = useMutation({
    mutationFn: (values: FormValues) =>
      updateDebt(installment.id, {
        description: values.description,
        originalAmount: values.amount,
        closingDate: values.closingDate || null,
        dueDate: values.dueDate || null,
      }),
    onSuccess: () => {
      toast({ title: t('debts.installmentEditSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['debts', parentDebtId] })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      onOpenChange(false)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  if (!canEdit) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t('debts.editInstallment', { n: installment.number })}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutate(v))} className="space-y-4">
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('common.description')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('debts.originalAmount')} ({installment.currency})
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={Number.isNaN(field.value) ? '' : field.value}
                      onChange={(e) => {
                        const val = e.target.valueAsNumber
                        field.onChange(Number.isNaN(val) ? undefined : val)
                      }}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="closingDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('debts.closingDate')}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('debts.dueDate')}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? t('common.saving') : t('common.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
