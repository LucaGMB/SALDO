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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'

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
  const [showSettlementCurrency, setShowSettlementCurrency] = useState(false)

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
            {/* Basic info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">{t('debts.basicInfo')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('common.description')}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={t('debts.exampleDescription')} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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
                            onChange={(e) => { const val = e.target.valueAsNumber; field.onChange(Number.isNaN(val) ? undefined : val); }}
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
                    name="originalCurrency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('common.currency')}</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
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
                </div>

                <div className="flex items-center gap-2">
                  <Switch
                    id="settlement-toggle"
                    checked={showSettlementCurrency}
                    onCheckedChange={(v) => {
                      setShowSettlementCurrency(v)
                      if (!v) form.setValue('settlementCurrency', undefined)
                    }}
                  />
                  <Label htmlFor="settlement-toggle" className="text-sm text-muted-foreground cursor-pointer">
                    {t('debts.useSettlementCurrency')}
                  </Label>
                </div>
                {showSettlementCurrency && (
                  <FormField
                    control={form.control}
                    name="settlementCurrency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('debts.settlementCurrencyLabel')}</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value ?? ''}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={t('common.optional')} />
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
                )}

                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('debts.dueDate')} ({t('common.optional')})
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Participants */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">{t('debts.participants')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  <Label>{t('debts.creditor')}</Label>
                  <div className="flex rounded-md border overflow-hidden">
                    <Button
                      type="button"
                      variant={creditorType === 'me' ? 'default' : 'ghost'}
                      className="flex-1 rounded-none h-9 text-sm"
                      onClick={() => form.setValue('creditorType', 'me')}
                    >
                      {t('common.me')}
                    </Button>
                    <Button
                      type="button"
                      variant={creditorType === 'contact' ? 'default' : 'ghost'}
                      className="flex-1 rounded-none h-9 text-sm border-l"
                      onClick={() => form.setValue('creditorType', 'contact')}
                    >
                      {t('contacts.titleSingular')}
                    </Button>
                  </div>
                  {creditorType === 'contact' && (
                    <FormField
                      control={form.control}
                      name="creditorContactId"
                      render={({ field }) => (
                        <FormItem>
                          {contactList.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              No tenés contactos. Creá uno primero en la sección Contactos.
                            </p>
                          ) : (
                            <Select onValueChange={field.onChange} value={field.value ?? ''}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder={t('contacts.titleSingular')} />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="text-foreground">
                                {contactList.map((c) => (
                                  <SelectItem key={c.id} value={c.id}>
                                    {c.firstName} {c.lastName}
                                    {c.nickname ? ` (${c.nickname})` : ''}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <Label>{t('debts.debtor')}</Label>
                  <div className="flex rounded-md border overflow-hidden">
                    <Button
                      type="button"
                      variant={debtorType === 'me' ? 'default' : 'ghost'}
                      className="flex-1 rounded-none h-9 text-sm"
                      onClick={() => form.setValue('debtorType', 'me')}
                    >
                      {t('common.me')}
                    </Button>
                    <Button
                      type="button"
                      variant={debtorType === 'contact' ? 'default' : 'ghost'}
                      className="flex-1 rounded-none h-9 text-sm border-l"
                      onClick={() => form.setValue('debtorType', 'contact')}
                    >
                      {t('contacts.titleSingular')}
                    </Button>
                  </div>
                  {form.formState.errors.debtorType && (
                    <p className="text-sm text-destructive">
                      {form.formState.errors.debtorType.message}
                    </p>
                  )}
                  {debtorType === 'contact' && (
                    <FormField
                      control={form.control}
                      name="debtorContactId"
                      render={({ field }) => (
                        <FormItem>
                          {contactList.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              No tenés contactos. Creá uno primero en la sección Contactos.
                            </p>
                          ) : (
                            <Select onValueChange={field.onChange} value={field.value ?? ''}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder={t('contacts.titleSingular')} />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="text-foreground">
                                {contactList.map((c) => (
                                  <SelectItem key={c.id} value={c.id}>
                                    {c.firstName} {c.lastName}
                                    {c.nickname ? ` (${c.nickname})` : ''}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Interest config */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">{t('debts.interestConfig')}</CardTitle>
                  <Switch
                    checked={interestEnabled}
                    onCheckedChange={(v) => {
                      setInterestEnabled(v)
                      form.setValue('interestEnabled', v)
                    }}
                  />
                </div>
              </CardHeader>
              {interestEnabled && (
                <CardContent className="space-y-3 border-t pt-3">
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
                              onChange={(e) => { const val = e.target.valueAsNumber; field.onChange(Number.isNaN(val) ? undefined : val); }}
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
                      name="interestType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.interest.type')}</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value ?? ''}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="SIMPLE">{t('debts.interest.SIMPLE')}</SelectItem>
                              <SelectItem value="COMPOUND">
                                {t('debts.interest.COMPOUND')}
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="accrualFrequency"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.interest.frequency')}</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value ?? ''}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="DAILY">{t('debts.interest.DAILY')}</SelectItem>
                              <SelectItem value="MONTHLY">
                                {t('debts.interest.MONTHLY')}
                              </SelectItem>
                              <SelectItem value="YEARLY">
                                {t('debts.interest.YEARLY')}
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="interestStartDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.interest.startDate')}</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              )}
            </Card>

            {/* Recurring config */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">{t('debts.recurringConfig')}</CardTitle>
                  <Switch
                    checked={recurringEnabled}
                    onCheckedChange={(v) => {
                      setRecurringEnabled(v)
                      form.setValue('recurringEnabled', v)
                    }}
                  />
                </div>
              </CardHeader>
              {recurringEnabled && (
                <CardContent className="space-y-3 border-t pt-3">
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="recurringFrequency"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.recurring.frequency')}</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value ?? ''}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="WEEKLY">
                                {t('debts.recurring.WEEKLY')}
                              </SelectItem>
                              <SelectItem value="MONTHLY">
                                {t('debts.recurring.MONTHLY')}
                              </SelectItem>
                              <SelectItem value="YEARLY">
                                {t('debts.recurring.YEARLY')}
                              </SelectItem>
                            </SelectContent>
                          </Select>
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
                              onChange={(e) => { const val = e.target.valueAsNumber; field.onChange(Number.isNaN(val) ? undefined : val); }}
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
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="recurringStartDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.recurring.startDate')}</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="recurringEndDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {t('debts.recurring.endDate')} ({t('common.optional')})
                          </FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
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
                            onChange={(e) => { const val = e.target.valueAsNumber; field.onChange(Number.isNaN(val) ? undefined : val); }}
                            onBlur={field.onBlur}
                            name={field.name}
                            ref={field.ref}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              )}
            </Card>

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
