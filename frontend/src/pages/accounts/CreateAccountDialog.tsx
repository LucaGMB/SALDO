import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createAccount, updateAccount } from '@/api/accounts'
import { toast } from '@/hooks/useToast'
import type { AccountDto, AccountType } from '@/types/api'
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

const ACCOUNT_TYPES: AccountType[] = ['CASH', 'BANK', 'DIGITAL_WALLET', 'BROKER', 'CRYPTO', 'OTHER']
const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

const COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#EC4899', // pink
  '#8B5CF6', // purple
  '#6366F1', // indigo
  '#14B8A6', // teal
  '#EF4444', // red
  '#6B7280', // gray
]

const formSchema = z.object({
  name: z.string().min(1, 'Requerido'),
  type: z.enum(['CASH', 'BANK', 'DIGITAL_WALLET', 'BROKER', 'CRYPTO', 'OTHER']),
  currency: z.string().min(1),
  initialBalance: z.number().default(0),
  color: z.string().optional(),
  includeInNetWorth: z.boolean().default(true),
})

type FormValues = z.infer<typeof formSchema>

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  accountToEdit?: AccountDto | null
}

export function CreateAccountDialog({ open, onOpenChange, accountToEdit }: Props) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      type: 'BANK',
      currency: 'ARS',
      initialBalance: 0,
      color: '#3B82F6',
      includeInNetWorth: true,
    },
  })

  useEffect(() => {
    if (accountToEdit) {
      form.reset({
        name: accountToEdit.name,
        type: accountToEdit.type,
        currency: accountToEdit.currency,
        initialBalance: accountToEdit.initialBalance,
        color: accountToEdit.color || '#3B82F6',
        includeInNetWorth: accountToEdit.includeInNetWorth,
      })
    } else {
      form.reset({
        name: '',
        type: 'BANK',
        currency: 'ARS',
        initialBalance: 0,
        color: '#3B82F6',
        includeInNetWorth: true,
      })
    }
  }, [accountToEdit, form, open])

  const { mutate, isPending } = useMutation({
    mutationFn: (values: FormValues) => {
      if (accountToEdit) {
        return updateAccount(accountToEdit.id, values)
      }
      return createAccount(values)
    },
    onSuccess: () => {
      toast({ title: t('common.save') })
      void queryClient.invalidateQueries({ queryKey: ['accounts'] })
      onOpenChange(false)
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{accountToEdit ? t('accounts.editAccount') : t('accounts.newAccount')}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutate(v))} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('accounts.name')}</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej: Santander Caja de Ahorro" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('accounts.type')}</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ACCOUNT_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {t(`accounts.types.${type}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CURRENCIES.map((curr) => (
                          <SelectItem key={curr} value={curr}>
                            {curr}
                          </SelectItem>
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
              name="initialBalance"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('accounts.initialBalance')}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormLabel>{t('accounts.color')}</FormLabel>
              <div className="flex gap-2 flex-wrap">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      form.watch('color') === c ? 'scale-125 border-foreground' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                    onClick={() => form.setValue('color', c)}
                  />
                ))}
              </div>
            </div>

            <FormField
              control={form.control}
              name="includeInNetWorth"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>{t('accounts.includeInNetWorth')}</FormLabel>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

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
