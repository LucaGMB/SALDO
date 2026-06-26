import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { createDebt } from '@/api/debts'
import { listContacts } from '@/api/contacts'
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
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'

const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

const schema = z
  .object({
    description: z.string().min(1, 'La descripcion es requerida'),
    originalAmount: z.number({ message: 'Ingresa un monto' }).positive('El monto debe ser mayor a cero'),
    originalCurrency: z.string().min(1),
    settlementCurrency: z.string().optional(),
    dueDate: z.string().optional(),
    creditorType: z.enum(['me', 'contact']),
    creditorContactId: z.string().optional(),
    debtorType: z.enum(['me', 'contact']),
    debtorContactId: z.string().optional(),
    interestEnabled: z.boolean(),
    interestRate: z.number().optional(),
    interestType: z.enum(['SIMPLE', 'COMPOUND']).optional(),
    accrualFrequency: z.enum(['DAILY', 'MONTHLY', 'YEARLY']).optional(),
    interestStartDate: z.string().optional(),
    recurringEnabled: z.boolean(),
    recurringFrequency: z.enum(['WEEKLY', 'MONTHLY', 'YEARLY']).optional(),
    recurringInterval: z.number().int().positive().optional(),
    recurringStartDate: z.string().optional(),
    recurringEndDate: z.string().optional(),
    recurringTotalInstallments: z.number().int().positive().optional(),
  })
  .refine((d) => !(d.creditorType === 'contact' && !d.creditorContactId), {
    message: 'Selecciona un contacto',
    path: ['creditorContactId'],
  })
  .refine((d) => !(d.debtorType === 'contact' && !d.debtorContactId), {
    message: 'Selecciona un contacto',
    path: ['debtorContactId'],
  })
  .refine((d) => !(d.creditorType === 'me' && d.debtorType === 'me'), {
    message: 'El acreedor y el deudor no pueden ser el mismo',
    path: ['debtorType'],
  })

type FormValues = z.infer<typeof schema>

interface CreateDebtDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateDebtDialog({ open, onOpenChange }: CreateDebtDialogProps) {
  const { t } = useTranslation()
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [interestEnabled, setInterestEnabled] = useState(false)
  const [recurringEnabled, setRecurringEnabled] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      description: '',
      originalCurrency: user?.preferredCurrency ?? 'ARS',
      creditorType: 'me',
      debtorType: 'contact',
      interestEnabled: false,
      recurringEnabled: false,
    },
  })

  const creditorType = form.watch('creditorType')
  const debtorType = form.watch('debtorType')

  const { data: contacts } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => listContacts({ size: 100 }),
    enabled: open,
  })

  const { mutate, isPending } = useMutation({
    mutationFn: (values: FormValues) => {
      const payload: Record<string, unknown> = {
        description: values.description,
        originalAmount: values.originalAmount,
        originalCurrency: values.originalCurrency,
        settlementCurrency: values.settlementCurrency || values.originalCurrency,
        dueDate: values.dueDate || null,
        estimatedExchangeRate: null,
        manualExchangeRate: null,
        creditorUserId: values.creditorType === 'me' ? user?.id : null,
        creditorContactId:
          values.creditorType === 'contact' ? (values.creditorContactId ?? null) : null,
        debtorUserId: values.debtorType === 'me' ? user?.id : null,
        debtorContactId:
          values.debtorType === 'contact' ? (values.debtorContactId ?? null) : null,
        interestConfig: {
          interestEnabled: values.interestEnabled,
          rate: values.interestEnabled ? (values.interestRate ?? null) : null,
          interestType: values.interestEnabled ? (values.interestType ?? null) : null,
          accrualFrequency: values.interestEnabled ? (values.accrualFrequency ?? null) : null,
          startDate: values.interestEnabled ? (values.interestStartDate ?? null) : null,
        },
        recurringConfig: {
          recurringEnabled: values.recurringEnabled,
          frequency: values.recurringEnabled ? (values.recurringFrequency ?? null) : null,
          intervalValue: values.recurringEnabled ? (values.recurringInterval ?? 1) : null,
          startDate: values.recurringEnabled ? (values.recurringStartDate ?? null) : null,
          endDate: values.recurringEnabled ? (values.recurringEndDate ?? null) : null,
          totalInstallments: values.recurringEnabled
            ? (values.recurringTotalInstallments ?? null)
            : null,
        },
      }
      return createDebt(payload)
    },
    onSuccess: () => {
      toast({ title: t('debts.createSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      form.reset()
      setInterestEnabled(false)
      setRecurringEnabled(false)
      onOpenChange(false)
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  function onSubmit(values: FormValues) {
    mutate(values)
  }

  const contactList = contacts?.content ?? []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('debts.newDebt')}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('common.description')}</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder={t('common.description')} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Amount + Currency */}
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="originalAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('debts.originalAmount')}</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={Number.isNaN(field.value) ? '' : field.value}
                        onChange={(e) => {
                          const val = e.target.valueAsNumber;
                          field.onChange(Number.isNaN(val) ? undefined : val);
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

              {interestEnabled && (
                <div className="space-y-3 pl-4 border-l-2 border-border">
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="interestRate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.interest.rate')} (%)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={Number.isNaN(field.value) ? '' : (field.value ?? '')}
                              onChange={(e) => {
                                const val = e.target.valueAsNumber;
                                field.onChange(Number.isNaN(val) ? undefined : val);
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
                    <FormField
                      control={form.control}
                      name="recurringInterval"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.recurring.interval')}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="1"
                              placeholder="1"
                              value={Number.isNaN(field.value) ? '' : (field.value ?? '')}
                              onChange={(e) => {
                                const val = e.target.valueAsNumber;
                                field.onChange(Number.isNaN(val) ? undefined : val);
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
                    <FormField
                      control={form.control}
                      name="recurringTotalInstallments"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('debts.recurring.totalInstallments')} ({t('common.optional')})
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="1"
                            placeholder="12"
                            value={Number.isNaN(field.value) ? '' : (field.value ?? '')}
                            onChange={(e) => {
                              const val = e.target.valueAsNumber;
                              field.onChange(Number.isNaN(val) ? undefined : val);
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
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? t('common.saving') : t('common.create')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
