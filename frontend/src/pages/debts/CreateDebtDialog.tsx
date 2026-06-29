import { useState, useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { createDebt, listDebts } from '@/api/debts'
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

const installmentItemSchema = z.object({
  number: z.number().int().positive(),
  amount: z.number().positive(),
  closingDate: z.string().min(1),
  dueDate: z.string().min(1),
})

function createSchema(t: (key: string) => string) {
  return z
    .object({
      description: z.string().min(1, t('validation.required')),
      originalAmount: z.number({ message: t('validation.enterAmount') }).positive(t('validation.positiveAmount')),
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
      installmentsEnabled: z.boolean(),
      installmentsCount: z.number().int().min(2).optional(),
      installmentsDateMode: z.enum(['AUTO', 'MANUAL']).optional(),
      installmentsFirstClosing: z.string().optional(),
      installmentsFirstDue: z.string().optional(),
      installmentsItems: z.array(installmentItemSchema).optional(),
    })
    .refine((d) => !(d.creditorType === 'contact' && !d.creditorContactId), {
      message: t('errors.selectContact'),
      path: ['creditorContactId'],
    })
    .refine((d) => !(d.debtorType === 'contact' && !d.debtorContactId), {
      message: t('errors.selectContact'),
      path: ['debtorContactId'],
    })
    .refine((d) => !(d.creditorType === 'me' && d.debtorType === 'me'), {
      message: t('errors.sameParty'),
      path: ['debtorType'],
    })
    .refine(
      (d) => !(d.installmentsEnabled && d.installmentsDateMode === 'AUTO' && !d.installmentsFirstClosing),
      { message: t('validation.firstClosingRequired'), path: ['installmentsFirstClosing'] }
    )
    .refine(
      (d) => !(d.installmentsEnabled && d.installmentsDateMode === 'AUTO' && !d.installmentsFirstDue),
      { message: t('validation.firstDueRequired'), path: ['installmentsFirstDue'] }
    )
}

type FormValues = z.infer<ReturnType<typeof createSchema>>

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
  const [installmentsEnabled, setInstallmentsEnabled] = useState(false)
  const [showSettlementCurrency, setShowSettlementCurrency] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      description: '',
      originalCurrency: user?.preferredCurrency ?? 'ARS',
      creditorType: 'me',
      debtorType: 'contact',
      interestEnabled: false,
      recurringEnabled: false,
      installmentsEnabled: false,
      installmentsCount: 3,
      installmentsDateMode: 'AUTO',
    },
  })

  const creditorType = form.watch('creditorType')
  const debtorType = form.watch('debtorType')
  const watchedDebtorContactId = form.watch('debtorContactId')
  const watchedCreditorContactId = form.watch('creditorContactId')
  const installmentsCount = form.watch('installmentsCount')
  const installmentsDateMode = form.watch('installmentsDateMode')
  const installmentsItems = form.watch('installmentsItems') ?? []
  const totalAmount = form.watch('originalAmount')

  const { data: contacts } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => listContacts({ size: 100 }),
  })

  const { data: recentDebts } = useQuery({
    queryKey: ['debts', 'contact-frequency'],
    queryFn: () => listDebts({ size: 50 }),
    enabled: open,
    staleTime: 1000 * 60 * 5,
  })

  const bestContactId = useMemo(() => {
    const contactList = contacts?.content ?? []
    if (contactList.length === 0) return null
    const freq: Record<string, number> = {}
    for (const debt of recentDebts?.content ?? []) {
      if (debt.creditorContactId) freq[debt.creditorContactId] = (freq[debt.creditorContactId] ?? 0) + 1
      if (debt.debtorContactId) freq[debt.debtorContactId] = (freq[debt.debtorContactId] ?? 0) + 1
    }
    return [...contactList].sort((a, b) => (freq[b.id] ?? 0) - (freq[a.id] ?? 0))[0]?.id ?? null
  }, [contacts, recentDebts])

  useEffect(() => {
    if (!open || !bestContactId) return
    if (creditorType === 'contact' && !watchedCreditorContactId) {
      form.setValue('creditorContactId', bestContactId)
    }
  }, [open, creditorType, bestContactId, watchedCreditorContactId, form])

  useEffect(() => {
    if (!open || !bestContactId) return
    if (debtorType === 'contact' && !watchedDebtorContactId) {
      form.setValue('debtorContactId', bestContactId)
    }
  }, [open, debtorType, bestContactId, watchedDebtorContactId, form])

  const { mutate, isPending } = useMutation({
    mutationFn: (values: FormValues) => {
      const payload = {
        description: values.description,
        originalAmount: values.originalAmount,
        originalCurrency: values.originalCurrency,
        settlementCurrency: values.settlementCurrency || values.originalCurrency,
        dueDate: values.dueDate || null,
        estimatedExchangeRate: null,
        manualExchangeRate: null,
        creditorUserId: values.creditorType === 'me' ? (user?.id ?? null) : null,
        creditorContactId:
          values.creditorType === 'contact' ? (values.creditorContactId ?? null) : null,
        debtorUserId: values.debtorType === 'me' ? (user?.id ?? null) : null,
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
        installmentConfig: values.installmentsEnabled
          ? {
              enabled: true,
              dateMode: values.installmentsDateMode ?? 'AUTO',
              totalInstallments: values.installmentsCount ?? 2,
              firstClosingDate: values.installmentsDateMode === 'AUTO' ? (values.installmentsFirstClosing ?? null) : null,
              firstDueDate: values.installmentsDateMode === 'AUTO' ? (values.installmentsFirstDue ?? null) : null,
              items: values.installmentsDateMode === 'MANUAL' ? (values.installmentsItems ?? []) : null,
            }
          : null,
      }
      return createDebt(payload)
    },
    onSuccess: () => {
      toast({ title: t('debts.createSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      form.reset()
      setInterestEnabled(false)
      setRecurringEnabled(false)
      setInstallmentsEnabled(false)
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
                              {t('contacts.noContactsCreate')}
                            </p>
                          ) : (
                            <Select onValueChange={field.onChange} value={watchedCreditorContactId ?? ''}>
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
                              {t('contacts.noContactsCreate')}
                            </p>
                          ) : (
                            <Select onValueChange={field.onChange} value={watchedDebtorContactId ?? ''}>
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

            {/* Installments (credit card) */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">{t('debts.installmentsConfig')}</CardTitle>
                  <Switch
                    checked={installmentsEnabled}
                    onCheckedChange={(v) => {
                      setInstallmentsEnabled(v)
                      form.setValue('installmentsEnabled', v)
                    }}
                  />
                </div>
              </CardHeader>
              {installmentsEnabled && (
                <CardContent className="space-y-3 border-t pt-3">
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="installmentsCount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.installmentsCount')}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="2"
                              placeholder="3"
                              value={Number.isNaN(field.value) ? '' : (field.value ?? '')}
                              onChange={(e) => {
                                const val = e.target.valueAsNumber
                                const count = Number.isNaN(val) ? undefined : val
                                field.onChange(count)
                                if (installmentsDateMode === 'MANUAL' && count && count >= 2) {
                                  const perAmount = totalAmount && !Number.isNaN(totalAmount)
                                    ? Math.round((totalAmount / count) * 100) / 100
                                    : 0
                                  const items = Array.from({ length: count }, (_, i) => ({
                                    number: i + 1,
                                    amount: perAmount,
                                    closingDate: '',
                                    dueDate: '',
                                  }))
                                  form.setValue('installmentsItems', items)
                                }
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
                      name="installmentsDateMode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.installmentsDateMode')}</FormLabel>
                          <Select
                            onValueChange={(v) => {
                              field.onChange(v)
                              if (v === 'MANUAL' && installmentsCount && installmentsCount >= 2) {
                                const perAmount = totalAmount && !Number.isNaN(totalAmount)
                                  ? Math.round((totalAmount / installmentsCount) * 100) / 100
                                  : 0
                                const items = Array.from({ length: installmentsCount }, (_, i) => ({
                                  number: i + 1,
                                  amount: perAmount,
                                  closingDate: '',
                                  dueDate: '',
                                }))
                                form.setValue('installmentsItems', items)
                              }
                            }}
                            value={field.value ?? 'AUTO'}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="AUTO">{t('debts.installmentsDateModeAuto')}</SelectItem>
                              <SelectItem value="MANUAL">{t('debts.installmentsDateModeManual')}</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {installmentsDateMode === 'AUTO' && (
                    <div className="grid grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="installmentsFirstClosing"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('debts.installmentsFirstClosing')}</FormLabel>
                            <FormControl>
                              <Input type="date" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="installmentsFirstDue"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('debts.installmentsFirstDue')}</FormLabel>
                            <FormControl>
                              <Input type="date" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}

                  {installmentsDateMode === 'MANUAL' && installmentsItems.length > 0 && (
                    <div className="space-y-2">
                      {installmentsItems.map((_, idx) => (
                        <div key={idx} className="grid grid-cols-4 gap-2 items-end p-2 rounded border bg-muted/30">
                          <div className="text-xs font-medium text-muted-foreground self-center">
                            {t('debts.installmentN', { n: idx + 1 })}
                          </div>
                          <FormField
                            control={form.control}
                            name={`installmentsItems.${idx}.amount`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">{t('debts.installmentAmount')}</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    className="h-8 text-xs"
                                    value={Number.isNaN(field.value) ? '' : (field.value ?? '')}
                                    onChange={(e) => { const val = e.target.valueAsNumber; field.onChange(Number.isNaN(val) ? 0 : val) }}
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
                            name={`installmentsItems.${idx}.closingDate`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">{t('debts.installmentClosing')}</FormLabel>
                                <FormControl>
                                  <Input type="date" className="h-8 text-xs" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name={`installmentsItems.${idx}.dueDate`}
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">{t('debts.installmentDue')}</FormLabel>
                                <FormControl>
                                  <Input type="date" className="h-8 text-xs" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      ))}
                    </div>
                  )}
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
