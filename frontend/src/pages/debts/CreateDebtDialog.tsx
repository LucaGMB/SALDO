import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { createDebt } from '@/api/debts'
import { listContacts } from '@/api/contacts'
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

const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

const schema = z.object({
  description: z.string().min(1),
  originalAmount: z.number().positive(),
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

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      description: '',
      originalCurrency: 'ARS',
      creditorType: 'me',
      debtorType: 'contact',
      interestEnabled: false,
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
      }
      return createDebt(payload)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      form.reset()
      setInterestEnabled(false)
      onOpenChange(false)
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
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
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

            {/* Settlement currency */}
            <FormField
              control={form.control}
              name="settlementCurrency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('common.currency')} ({t('common.optional')})
                  </FormLabel>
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

            {/* Due date */}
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

            {/* Creditor */}
            <div className="space-y-2">
              <Label>{t('debts.creditor')}</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    value="me"
                    checked={creditorType === 'me'}
                    onChange={() => form.setValue('creditorType', 'me')}
                    className="accent-primary"
                  />
                  {t('common.yes')} (Me)
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    value="contact"
                    checked={creditorType === 'contact'}
                    onChange={() => form.setValue('creditorType', 'contact')}
                    className="accent-primary"
                  />
                  {t('contacts.titleSingular')}
                </label>
              </div>
              {creditorType === 'contact' && (
                <FormField
                  control={form.control}
                  name="creditorContactId"
                  render={({ field }) => (
                    <FormItem>
                      <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('contacts.titleSingular')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {contactList.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.firstName} {c.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {/* Debtor */}
            <div className="space-y-2">
              <Label>{t('debts.debtor')}</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    value="me"
                    checked={debtorType === 'me'}
                    onChange={() => form.setValue('debtorType', 'me')}
                    className="accent-primary"
                  />
                  {t('common.yes')} (Me)
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="radio"
                    value="contact"
                    checked={debtorType === 'contact'}
                    onChange={() => form.setValue('debtorType', 'contact')}
                    className="accent-primary"
                  />
                  {t('contacts.titleSingular')}
                </label>
              </div>
              {debtorType === 'contact' && (
                <FormField
                  control={form.control}
                  name="debtorContactId"
                  render={({ field }) => (
                    <FormItem>
                      <Select onValueChange={field.onChange} value={field.value ?? ''}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={t('contacts.titleSingular')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {contactList.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.firstName} {c.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {/* Interest toggle */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>{t('debts.interestConfig')}</Label>
                <Switch
                  checked={interestEnabled}
                  onCheckedChange={(v) => {
                    setInterestEnabled(v)
                    form.setValue('interestEnabled', v)
                  }}
                />
              </div>

              {interestEnabled && (
                <div className="space-y-3 pl-4 border-l-2 border-border">
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="interestRate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('debts.interest.rate')}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={Number.isNaN(field.value) ? '' : (field.value ?? '')}
                              onChange={(e) => field.onChange(e.target.valueAsNumber)}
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
