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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { DebtDto, DebtStatus } from '@/types/api'

const EDITABLE_STATUSES: DebtStatus[] = ['FUTURA', 'ACTIVA', 'PARCIALMENTE_PAGADA', 'VENCIDA']
const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

function createSchema(t: (key: string) => string) {
  return z.object({
    description: z.string().min(1, t('validation.required')).max(500),
    originalAmount: z.number({ message: t('validation.enterAmount') }).positive(t('validation.positiveAmount')),
    dueDate: z.string().optional(),
    closingDate: z.string().optional(),
    totalInstallments: z.number().int().min(1).optional(),
    settlementCurrency: z.string().optional(),
    manualExchangeRate: z.number().positive().optional(),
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

  const isCardDebt = debt.cardId != null
  // Card debts keep an informational installment count but behave as a single debt.
  const isInstallmentParent = (debt.installmentCount ?? 0) > 0 && !isCardDebt
  const showInstallmentCount = isInstallmentParent || isCardDebt
  const showDates = !isInstallmentParent

  const defaults: FormValues = {
    description: debt.description,
    originalAmount: debt.originalAmount,
    dueDate: debt.dueDate ?? '',
    closingDate: debt.closingDate ?? '',
    totalInstallments: debt.installmentCount ?? undefined,
    settlementCurrency: debt.settlementCurrency ?? debt.originalCurrency,
    manualExchangeRate: debt.manualExchangeRate ?? undefined,
  }

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: defaults,
  })

  useEffect(() => {
    if (open) {
      form.reset(defaults)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, debt])

  const settlementCurrency = form.watch('settlementCurrency')
  const originalAmount = form.watch('originalAmount')
  const manualExchangeRate = form.watch('manualExchangeRate')
  const showExchange = !!settlementCurrency && settlementCurrency !== debt.originalCurrency
  const agreedAmount =
    manualExchangeRate != null && !Number.isNaN(manualExchangeRate) && !Number.isNaN(originalAmount)
      ? originalAmount * manualExchangeRate
      : undefined

  const { mutate, isPending } = useMutation({
    mutationFn: (values: FormValues) =>
      updateDebt(debt.id, {
        description: values.description,
        originalAmount: values.originalAmount,
        dueDate: showDates ? (values.dueDate || null) : null,
        closingDate: showDates ? (values.closingDate || null) : null,
        totalInstallments: showInstallmentCount ? (values.totalInstallments ?? null) : null,
        settlementCurrency: values.settlementCurrency || debt.originalCurrency,
        manualExchangeRate:
          values.settlementCurrency && values.settlementCurrency !== debt.originalCurrency
            ? (values.manualExchangeRate ?? null)
            : null,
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

            {showInstallmentCount && (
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

            {/* Forma de pago: moneda de liquidación + valor de cambio / monto acordado */}
            <FormField
              control={form.control}
              name="settlementCurrency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('debts.settlementCurrencyLabel')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={debt.originalCurrency} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {showExchange && (
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={form.control}
                  name="manualExchangeRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('debts.exchangeRateLabel')}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.0001"
                          placeholder="0.00"
                          value={field.value == null || Number.isNaN(field.value) ? '' : field.value}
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
                <FormItem>
                  <FormLabel>
                    {t('debts.agreedAmountLabel')} ({settlementCurrency})
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={agreedAmount == null ? '' : Number(agreedAmount.toFixed(2))}
                      onChange={(e) => {
                        const val = e.target.valueAsNumber
                        if (Number.isNaN(val) || !originalAmount) {
                          form.setValue('manualExchangeRate', undefined)
                        } else {
                          form.setValue('manualExchangeRate', val / originalAmount)
                        }
                      }}
                    />
                  </FormControl>
                </FormItem>
              </div>
            )}

            {showDates && (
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
