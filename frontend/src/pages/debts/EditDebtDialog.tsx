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
import type { DebtDto, DebtStatus } from '@/types/api'

const EDITABLE_STATUSES: DebtStatus[] = ['FUTURA', 'ACTIVA', 'PARCIALMENTE_PAGADA', 'VENCIDA']

function createSchema(t: (key: string) => string) {
  return z.object({
    description: z.string().min(1, t('validation.required')).max(500),
    originalAmount: z.number({ message: t('validation.enterAmount') }).positive(t('validation.positiveAmount')),
    dueDate: z.string().optional(),
    closingDate: z.string().optional(),
    totalInstallments: z.number().int().min(1).optional(),
  })
}

type FormValues = z.infer<ReturnType<typeof createSchema>>

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  debt: DebtDto
}

export function EditDebtDialog({ open, onOpenChange, debt }: Props) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const isInstallmentParent = (debt.installmentCount ?? 0) > 0

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      description: debt.description,
      originalAmount: debt.originalAmount,
      dueDate: debt.dueDate ?? '',
      closingDate: debt.closingDate ?? '',
      totalInstallments: debt.installmentCount ?? undefined,
    },
  })

  useEffect(() => {
    if (open) {
      form.reset({
        description: debt.description,
        originalAmount: debt.originalAmount,
        dueDate: debt.dueDate ?? '',
        closingDate: debt.closingDate ?? '',
        totalInstallments: debt.installmentCount ?? undefined,
      })
    }
  }, [open, debt, form])

  const { mutate, isPending } = useMutation({
    mutationFn: (values: FormValues) =>
      updateDebt(debt.id, {
        description: values.description,
        originalAmount: values.originalAmount,
        dueDate: values.dueDate || null,
        closingDate: values.closingDate || null,
        totalInstallments: isInstallmentParent ? (values.totalInstallments ?? null) : null,
      }),
    onSuccess: () => {
      toast({ title: t('debts.editSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['debts', debt.id] })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      onOpenChange(false)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  if (!EDITABLE_STATUSES.includes(debt.status)) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('debts.editDebt')}</DialogTitle>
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
              name="originalAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('debts.originalAmount')} ({debt.originalCurrency})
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

            {isInstallmentParent && (
              <FormField
                control={form.control}
                name="totalInstallments"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('debts.installmentsCount')}</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        value={field.value ?? ''}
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
            )}

            {!isInstallmentParent && (
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="closingDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('debts.closingDate')} ({t('common.optional')})</FormLabel>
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
                      <FormLabel>{t('debts.dueDate')} ({t('common.optional')})</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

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
