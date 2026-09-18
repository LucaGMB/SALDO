import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { recordPayment } from '@/api/payments'
import { uploadPaymentAttachment } from '@/api/attachments'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { NumberInput } from '@/components/NumberInput'

const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

function createSchema(t: (key: string) => string) {
  return z.object({
    amount: z.number({ message: t('validation.enterAmount') }).positive(),
    currency: z.string().min(1),
    paidAt: z.string().min(1),
    description: z.string().optional(),
    exchangeRate: z.number().optional(),
    accountId: z.string().optional(),
  })
}

type FormValues = z.infer<ReturnType<typeof createSchema>>

interface RecordPaymentDialogProps {
  debtId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultCurrency?: string
  showExchangeRate?: boolean
  showFileUpload?: boolean
}

export function RecordPaymentDialog({
  debtId,
  open,
  onOpenChange,
  defaultCurrency = 'ARS',
  showExchangeRate = false,
  showFileUpload = false,
}: RecordPaymentDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [paymentFile, setPaymentFile] = useState<File | null>(null)

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => listAccounts(),
    enabled: open,
  })

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      currency: defaultCurrency,
      paidAt: new Date().toISOString().split('T')[0],
      accountId: undefined,
    },
  })

  const { mutate, isPending } = useMutation({
    mutationFn: async (values: FormValues) => {
      const payment = await recordPayment(debtId, {
        amount: values.amount,
        currency: values.currency,
        paidAt: values.paidAt,
        description: values.description ?? null,
        exchangeRate: values.exchangeRate ?? null,
        accountId: values.accountId ? values.accountId : null,
      })
      if (paymentFile && showFileUpload) {
        await uploadPaymentAttachment(payment.id, paymentFile)
      }
      return payment
    },
    onSuccess: () => {
      toast({ title: t('payments.createSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['payments', debtId] })
      void queryClient.invalidateQueries({ queryKey: ['debts', debtId] })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      void queryClient.invalidateQueries({ queryKey: ['accounts'] })
      void queryClient.invalidateQueries({ queryKey: ['movements'] })
      form.reset({ currency: defaultCurrency, paidAt: new Date().toISOString().split('T')[0], accountId: undefined })
      setPaymentFile(null)
      onOpenChange(false)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  if (!open) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('payments.newPayment')}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutate(v))} className="space-y-4">
            <div className={showExchangeRate ? 'grid grid-cols-2 gap-3' : 'space-y-4'}>
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('payments.amount')}</FormLabel>
                    <FormControl>
                      <NumberInput
                        step="0.01"
                        placeholder="0.00"
                        value={field.value}
                        onChange={field.onChange}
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
                name="currency"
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
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="paidAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('payments.paidAt')}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('common.description')} ({t('common.optional')})
                  </FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {showExchangeRate && (
              <FormField
                control={form.control}
                name="exchangeRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('payments.exchangeRate')} ({t('common.optional')})
                    </FormLabel>
                    <FormControl>
                      <NumberInput
                        step="0.0001"
                        placeholder="1.0"
                        value={field.value}
                        onChange={field.onChange}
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

            <FormField
              control={form.control}
              name="accountId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Afectar Cuenta / Billetera ({t('common.optional')})</FormLabel>
                  <Select
                    value={field.value ?? 'none'}
                    onValueChange={(val) => field.onChange(val === 'none' ? undefined : val)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Sin vincular (no modifica saldos)" />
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
                  <FormMessage />
                </FormItem>
              )}
            />

            {showFileUpload && (
              <div className="space-y-2">
                <Label>{t('attachments.uploadReceipt')} ({t('common.optional')})</Label>
                <Input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => setPaymentFile(e.target.files?.[0] ?? null)}
                />
                {paymentFile && (
                  <p className="text-xs text-muted-foreground truncate">{paymentFile.name}</p>
                )}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { onOpenChange(false); setPaymentFile(null) }}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? t('common.saving') : t('payments.confirmRecord')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
