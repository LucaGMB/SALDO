import { useState, useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { createDebt, listDebts } from '@/api/debts'
import { listContacts } from '@/api/contacts'
import { listCards } from '@/api/cards'
import { listAccounts } from '@/api/accounts'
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

function createSchema(t: (key: string) => string) {
  return z
    .object({
      description: z.string().min(1, t('validation.required')),
      originalAmount: z.number({ message: t('validation.enterAmount') }).positive(t('validation.positiveAmount')),
      originalCurrency: z.string().min(1),
      settlementCurrency: z.string().optional(),
      manualExchangeRate: z.number().positive().optional(),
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
      installmentsCount: z.number().int().min(1).optional(),
      installmentsFirstClosing: z.string().optional(),
      installmentsFirstDue: z.string().optional(),
      cardId: z.number().optional(),
      accountId: z.string().optional(),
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
      (d) => !(d.installmentsEnabled && !d.installmentsFirstClosing),
      { message: t('validation.firstClosingRequired'), path: ['installmentsFirstClosing'] }
    )
    .refine(
      (d) => !(d.installmentsEnabled && !d.installmentsFirstDue),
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
      installmentsCount: 1,
    },
  })

  const creditorType = form.watch('creditorType')
  const debtorType = form.watch('debtorType')
  const watchedDebtorContactId = form.watch('debtorContactId')
  const watchedCreditorContactId = form.watch('creditorContactId')
  const installmentsCount = form.watch('installmentsCount')
  const selectedCardId = form.watch('cardId')
  const watchedOriginalCurrency = form.watch('originalCurrency')
  const watchedSettlementCurrency = form.watch('settlementCurrency')
  const watchedManualRate = form.watch('manualExchangeRate')
  const watchedOriginalAmount = form.watch('originalAmount')
  const showExchange =
    showSettlementCurrency &&
    !!watchedSettlementCurrency &&
    watchedSettlementCurrency !== watchedOriginalCurrency
  const createAgreedAmount =
    watchedManualRate != null && !Number.isNaN(watchedManualRate) && !Number.isNaN(watchedOriginalAmount)
      ? watchedOriginalAmount * watchedManualRate
      : undefined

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

  const { data: cards = [] } = useQuery({
    queryKey: ['cards'],
    queryFn: () => listCards(),
  })

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => listAccounts(),
    enabled: open,
  })

  useEffect(() => {
    if (!installmentsEnabled) return
    const card = cards.find((c) => c.id === selectedCardId)
    if (!card) return
    if (card.currentClosingDate) form.setValue('installmentsFirstClosing', card.currentClosingDate)
    if (card.currentDueDate) form.setValue('installmentsFirstDue', card.currentDueDate)
  }, [selectedCardId, installmentsEnabled, cards, form])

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
        manualExchangeRate:
          values.settlementCurrency && values.settlementCurrency !== values.originalCurrency
            ? (values.manualExchangeRate ?? null)
            : null,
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
              dateMode: 'AUTO',
              totalInstallments: values.installmentsCount ?? 1,
              firstClosingDate: values.installmentsFirstClosing ?? null,
              firstDueDate: values.installmentsFirstDue ?? null,
              items: null,
              cardId: values.cardId ?? null,
            }
          : null,
        accountId: values.accountId ? values.accountId : null,
      }
      return createDebt(payload)
    },
    onSuccess: () => {
      toast({ title: t('debts.createSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      void queryClient.invalidateQueries({ queryKey: ['debtStats'] })
      void queryClient.invalidateQueries({ queryKey: ['accounts'] })
      void queryClient.invalidateQueries({ queryKey: ['movements'] })
      form.reset({
        originalCurrency: user?.preferredCurrency ?? 'ARS',
        creditorType: 'me',
        debtorType: 'contact',
        interestEnabled: false,
        recurringEnabled: false,
        installmentsEnabled: false,
        installmentsCount: 1,
        accountId: undefined,
      })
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
                    <div className="space-y-2">
                      <Label>
                        {t('debts.agreedAmountLabel')} ({watchedSettlementCurrency})
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={createAgreedAmount == null ? '' : Number(createAgreedAmount.toFixed(2))}
                        onChange={(e) => {
                          const val = e.target.valueAsNumber
                          if (Number.isNaN(val) || !watchedOriginalAmount) {
                            form.setValue('manualExchangeRate', undefined)
                          } else {
                            form.setValue('manualExchangeRate', val / watchedOriginalAmount)
                          }
                        }}
                      />
                    </div>
                  </div>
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

            {/* Account linking (optional) */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Afectar Cuenta / Billetera ({t('common.optional')})</CardTitle>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="accountId"
                  render={({ field }) => (
                    <FormItem>
                      <Select
                        value={field.value ?? 'none'}
                        onValueChange={(val) => field.onChange(val === 'none' ? undefined : val)}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Sin vincular a cuenta (no modifica saldos)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Sin vincular (no modifica saldos)</SelectItem>
                          {accounts.map((acc) => (
                            <SelectItem key={acc.id} value={acc.id}>
                              {acc.name} ({acc.currency})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Si prestaste dinero de tu cuenta o te ingresó un préstamo, actualiza el saldo automáticamente.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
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

            {/* Con tarjeta */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">{t('cards.withCard')}</CardTitle>
                  <Switch
                    checked={installmentsEnabled}
                    onCheckedChange={(v) => {
                      setInstallmentsEnabled(v)
                      form.setValue('installmentsEnabled', v)
                      if (!v) {
                        form.setValue('cardId', undefined)
                        form.setValue('installmentsFirstClosing', undefined)
                        form.setValue('installmentsFirstDue', undefined)
                      }
                    }}
                  />
                </div>
              </CardHeader>
              {installmentsEnabled && (
                <CardContent className="space-y-3 border-t pt-3">
                  <FormField
                    control={form.control}
                    name="cardId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('cards.titleSingular')}</FormLabel>
                        {cards.length === 0 ? (
                          <p className="text-xs text-muted-foreground">{t('cards.noCardsCreate')}</p>
                        ) : (
                          <Select
                            onValueChange={(v) => field.onChange(Number(v))}
                            value={field.value != null ? String(field.value) : ''}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder={t('cards.selectCard')} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {cards.map((c) => (
                                <SelectItem key={c.id} value={String(c.id)}>
                                  {c.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="installmentsCount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('debts.installmentsCount')}</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="1"
                            placeholder="1"
                            value={Number.isNaN(field.value) ? '' : (field.value ?? '')}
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
                      name="installmentsFirstClosing"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.installmentsFirstClosing')}</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} value={field.value ?? ''} />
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
                            <Input type="date" {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  {(installmentsCount ?? 1) > 1 && (
                    <p className="text-xs text-muted-foreground">
                      {t('cards.subsequentMonths', { count: (installmentsCount ?? 1) - 1 })}
                    </p>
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
