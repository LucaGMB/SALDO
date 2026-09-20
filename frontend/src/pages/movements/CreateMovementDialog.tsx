import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createMovement } from '@/api/movements'
import { listAccounts } from '@/api/accounts'
import { listCategories } from '@/api/categories'
import { listCards } from '@/api/cards'
import { toast } from '@/hooks/useToast'
import type { MovementType } from '@/types/api'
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

const createSchema = (t: (key: string) => string) =>
  z
    .object({
      type: z.enum(['EXPENSE', 'INCOME', 'TRANSFER']),
      amount: z.number().positive(t('movements.validation.amountPositive')),
      currency: z.string().min(1),
      accountId: z.string().optional(),
      destinationAccountId: z.string().optional(),
      categoryId: z.string().optional(),
      cardId: z.number().optional(),
      date: z.string().min(1, t('movements.validation.dateRequired')),
      description: z.string().min(1, t('movements.validation.descriptionRequired')),
      notes: z.string().optional(),
      exchangeRate: z.number().positive().optional(),
    })
    .refine(
      (d) => !(d.type === 'TRANSFER' && (!d.accountId || !d.destinationAccountId)),
      {
        message: t('movements.validation.transferAccountsRequired'),
        path: ['destinationAccountId'],
      }
    )
    .refine(
      (d) => !(d.type === 'TRANSFER' && d.accountId === d.destinationAccountId),
      {
        message: t('movements.validation.accountsMustDiffer'),
        path: ['destinationAccountId'],
      }
    )

type FormValues = z.infer<ReturnType<typeof createSchema>>

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateMovementDialog({ open, onOpenChange }: Props) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => listAccounts(false),
    enabled: open,
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => listCategories(),
    enabled: open,
  })

  const { data: cards = [] } = useQuery({
    queryKey: ['cards'],
    queryFn: listCards,
    enabled: open,
  })

  const form = useForm<FormValues>({
    resolver: zodResolver(createSchema(t)),
    defaultValues: {
      type: 'EXPENSE',
      amount: 0,
      currency: 'ARS',
      date: new Date().toISOString().split('T')[0],
      description: '',
      notes: '',
    },
  })

  const movementType = form.watch('type')
  const selectedAccountId = form.watch('accountId')

  // Auto-set currency when account is selected
  useEffect(() => {
    if (selectedAccountId) {
      const acc = accounts.find((a) => a.id === selectedAccountId)
      if (acc) {
        form.setValue('currency', acc.currency)
      }
    }
  }, [selectedAccountId, accounts, form])

  // Filter categories by type
  const filteredCategories = categories.filter((c) =>
    movementType === 'TRANSFER' ? false : c.type === movementType
  )

  const { mutate, isPending } = useMutation({
    mutationFn: (values: FormValues) => {
      return createMovement({
        type: values.type,
        amount: values.amount,
        currency: values.currency,
        accountId: values.accountId || null,
        destinationAccountId: values.type === 'TRANSFER' ? values.destinationAccountId || null : null,
        categoryId: values.type !== 'TRANSFER' ? values.categoryId || null : null,
        cardId: values.cardId || null,
        date: values.date,
        description: values.description,
        notes: values.notes || null,
        exchangeRate: values.exchangeRate || null,
      })
    },
    onSuccess: () => {
      toast({ title: t('common.save') })
      void queryClient.invalidateQueries({ queryKey: ['movements'] })
      void queryClient.invalidateQueries({ queryKey: ['accounts'] })
      form.reset({
        type: 'EXPENSE',
        amount: 0,
        currency: 'ARS',
        date: new Date().toISOString().split('T')[0],
        description: '',
        notes: '',
      })
      onOpenChange(false)
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('movements.newMovement')}</DialogTitle>
        </DialogHeader>

        <Tabs
          value={movementType}
          onValueChange={(val) => form.setValue('type', val as MovementType)}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="EXPENSE">{t('movements.expense')}</TabsTrigger>
            <TabsTrigger value="INCOME">{t('movements.income')}</TabsTrigger>
            <TabsTrigger value="TRANSFER">{t('movements.transfer')}</TabsTrigger>
          </TabsList>
        </Tabs>

        <Form {...form}>
          <form onSubmit={form.handleSubmit((v) => mutate(v))} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('movements.amount')}</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="any"
                        placeholder="0.00"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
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
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('movements.description')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('movements.descriptionPlaceholder')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Source Account */}
            <FormField
              control={form.control}
              name="accountId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {movementType === 'TRANSFER'
                      ? t('movements.sourceAccount')
                      : t('movements.account')}
                  </FormLabel>
                  <Select value={field.value ?? ''} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('movements.accountPlaceholder')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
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

            {/* Destination Account (Only for TRANSFER) */}
            {movementType === 'TRANSFER' && (
              <FormField
                control={form.control}
                name="destinationAccountId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('movements.destinationAccount')}</FormLabel>
                    <Select value={field.value ?? ''} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('movements.destinationAccountPlaceholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {accounts
                          .filter((acc) => acc.id !== selectedAccountId)
                          .map((acc) => (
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
            )}

            {/* Category (Only for EXPENSE & INCOME) */}
            {movementType !== 'TRANSFER' && (
              <FormField
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('movements.category')}</FormLabel>
                    <Select value={field.value ?? ''} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('movements.categoryPlaceholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {filteredCategories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Optional Card for EXPENSE */}
            {movementType === 'EXPENSE' && cards.length > 0 && (
              <FormField
                control={form.control}
                name="cardId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('movements.card')}</FormLabel>
                    <Select
                      value={field.value ? String(field.value) : 'none'}
                      onValueChange={(val) => field.onChange(val === 'none' ? undefined : Number(val))}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('movements.cardNonePlaceholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">{t('movements.cardNone')}</SelectItem>
                        {cards.map((card) => (
                          <SelectItem key={card.id} value={String(card.id)}>
                            {card.name}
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
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('movements.date')}</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('movements.notes')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('movements.notesPlaceholder')} {...field} />
                  </FormControl>
                  <FormMessage />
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
