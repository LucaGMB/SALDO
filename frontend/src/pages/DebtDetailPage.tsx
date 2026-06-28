import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  ArrowLeft, Archive, Pencil, Plus, TrendingUp, Users, Repeat, Paperclip, Share2,
} from 'lucide-react'
import { getDebt, archiveDebt, listDebts, sendDebtInvitation } from '@/api/debts'
import { EditDebtDialog } from '@/pages/debts/EditDebtDialog'
import { EditInstallmentDialog } from '@/pages/debts/EditInstallmentDialog'
import { listPayments, recordPayment } from '@/api/payments'
import { getAuditLog } from '@/api/audit'
import { uploadPaymentAttachment } from '@/api/attachments'
import { getContact } from '@/api/contacts'
import { useAuthStore } from '@/store/authStore'
import { toast } from '@/hooks/useToast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DebtStatusBadge } from '@/components/DebtStatusBadge'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ListSkeleton, CardSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { format } from 'date-fns'

const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

const paymentSchema = z.object({
  amount: z.number({ message: 'Ingresa un monto' }).positive(),
  currency: z.string().min(1),
  paidAt: z.string().min(1),
  description: z.string().optional(),
  exchangeRate: z.number().optional(),
})

type PaymentFormValues = z.infer<typeof paymentSchema>

function ParticipantName({
  userId,
  contactId,
  fallback,
  name,
}: {
  userId: string | null
  contactId: string | null
  fallback: string
  name?: string | null
}) {
  const { user } = useAuthStore()

  const { data: contact } = useQuery({
    queryKey: ['contacts', contactId],
    queryFn: () => getContact(contactId!),
    enabled: !!contactId,
  })

  if (userId && userId === user?.id) return <span className="font-medium">{user.displayName || user.email}</span>
  if (contact) return <span className="font-medium">{contact.firstName} {contact.lastName}</span>
  if (name) return <span className="font-medium">{name}</span>
  return <span className="text-muted-foreground">{fallback}</span>
}

export default function DebtDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()

  const [editOpen, setEditOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [paymentFile, setPaymentFile] = useState<File | null>(null)
  const [editingInstallment, setEditingInstallment] = useState<string | null>(null)

  const { data: debt, isLoading } = useQuery({
    queryKey: ['debts', id],
    queryFn: () => getDebt(id!),
    enabled: !!id,
    refetchInterval: 1000 * 30,
  })

  const { data: payments, isLoading: loadingPayments } = useQuery({
    queryKey: ['payments', id],
    queryFn: () => listPayments(id!),
    enabled: !!id,
    refetchInterval: 1000 * 30,
  })

  const { data: auditLog, isLoading: loadingAudit } = useQuery({
    queryKey: ['audit', id],
    queryFn: () => getAuditLog('DEBT', id!),
    enabled: !!id,
    refetchInterval: 1000 * 60,
  })

  const isInstallmentParent = (debt?.installmentCount ?? 0) > 0
  const isRecurringParent = !!(debt?.recurringConfig?.recurringEnabled) && !debt?.parentDebtId

  const contactParticipantId = debt?.creditorContactId ?? debt?.debtorContactId ?? null
  const { data: contactParticipant } = useQuery({
    queryKey: ['contacts', contactParticipantId],
    queryFn: () => getContact(contactParticipantId!),
    enabled: !!contactParticipantId,
  })
  const canSendInvitation = !!(contactParticipant?.linkedUserId)

  const { data: recurringInstallments, isLoading: loadingRecurring } = useQuery({
    queryKey: ['debts', 'recurring-of', id],
    queryFn: async () => {
      const response = await listDebts({ size: 200 })
      return response.content
        .filter((d) => d.parentDebtId === id)
        .sort((a, b) => (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0))
    },
    enabled: !!id && isRecurringParent,
  })

  const creditInstallments = debt?.installments ?? null
  const showInstallmentsTab = isInstallmentParent || isRecurringParent
  const loadingInstallments = isInstallmentParent ? false : loadingRecurring

  const { mutate: doSendInvitation, isPending: sendingInvitation } = useMutation({
    mutationFn: () => sendDebtInvitation(id!),
    onSuccess: () => toast({ title: t('debts.invitationSent') }),
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast({ title: msg ?? t('errors.generic'), variant: 'destructive' })
    },
  })

  const { mutate: doArchive, isPending: archiving } = useMutation({
    mutationFn: () => archiveDebt(id!),
    onSuccess: () => {
      toast({ title: t('debts.archiveSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      void queryClient.invalidateQueries({ queryKey: ['debts', id] })
      navigate('/app/debts', { replace: true })
      setArchiveOpen(false)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  const paymentForm = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      currency: debt?.originalCurrency ?? 'ARS',
      paidAt: new Date().toISOString().split('T')[0],
    },
  })

  const { mutate: doPayment, isPending: recordingPayment } = useMutation({
    mutationFn: async (values: PaymentFormValues) => {
      const payment = await recordPayment(id!, {
        amount: values.amount,
        currency: values.currency,
        paidAt: values.paidAt,
        description: values.description ?? null,
        exchangeRate: values.exchangeRate ?? null,
      })
      if (paymentFile) {
        await uploadPaymentAttachment(payment.id, paymentFile)
      }
      return payment
    },
    onSuccess: () => {
      toast({ title: t('payments.createSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['payments', id] })
      void queryClient.invalidateQueries({ queryKey: ['debts', id] })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      paymentForm.reset({
        currency: debt?.originalCurrency ?? 'ARS',
        paidAt: new Date().toISOString().split('T')[0],
      })
      setPaymentFile(null)
      setPaymentOpen(false)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    )
  }

  if (!debt) {
    return (
      <EmptyState
        title={t('errors.notFound')}
        action={{ label: t('common.back'), onClick: () => navigate('/app/debts') }}
      />
    )
  }

  const isInstallmentChild = !!debt.parentDebtId
  const isCreditor = debt.creditorUserId === user?.id
  const isDebtor = debt.debtorUserId === user?.id
  const EDITABLE_STATUSES = ['FUTURA', 'ACTIVA', 'PARCIALMENTE_PAGADA', 'VENCIDA'] as const
  const canEdit = EDITABLE_STATUSES.includes(debt.status as typeof EDITABLE_STATUSES[number])

  const paid = debt.originalAmount - debt.balance
  const paidPct = debt.originalAmount > 0 ? Math.min(100, (paid / debt.originalAmount) * 100) : 0

  if (isInstallmentChild) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            onClick={() => navigate(`/app/debts/${debt.parentDebtId}`)}
            aria-label={t('installments.backToParent')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground mb-0.5">{t('installments.backToParent')}</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-foreground truncate">
                {t('installments.title', { n: debt.installmentNumber })}
              </h1>
              <DebtStatusBadge status={debt.status} />
              {isCreditor && (
                <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
                  {t('debts.youAreCreditor')}
                </Badge>
              )}
              {isDebtor && (
                <Badge variant="outline" className="text-red-600 border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-800">
                  {t('debts.youAreDebtor')}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{t('debts.paidAmount')}</span>
            <span>
              <CurrencyAmount amount={paid} currency={debt.originalCurrency} />
              {' / '}
              <CurrencyAmount amount={debt.originalAmount} currency={debt.originalCurrency} />
            </span>
          </div>
          <Progress value={paidPct} className="h-2" />
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          {debt.closingDate && (
            <Card>
              <CardContent className="py-3 px-4">
                <p className="text-xs text-muted-foreground">{t('debts.closingDate')}</p>
                <p className="font-medium">{format(new Date(debt.closingDate), 'dd/MM/yyyy')}</p>
              </CardContent>
            </Card>
          )}
          {debt.dueDate && (
            <Card>
              <CardContent className="py-3 px-4">
                <p className="text-xs text-muted-foreground">{t('debts.dueDate')}</p>
                <p className="font-medium">{format(new Date(debt.dueDate), 'dd/MM/yyyy')}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('payments.title')}</h2>
          <Button
            size="sm"
            onClick={() => setPaymentOpen(true)}
            disabled={debt.status === 'PAGADA' || debt.archived}
          >
            <Plus className="h-4 w-4" />
            {t('payments.newPayment')}
          </Button>
        </div>

        {loadingPayments ? (
          <ListSkeleton rows={3} />
        ) : (payments?.content.length ?? 0) === 0 ? (
          <EmptyState
            title={t('payments.noPayments')}
            action={
              debt.status !== 'PAGADA' && !debt.archived
                ? { label: t('payments.newPayment'), onClick: () => setPaymentOpen(true) }
                : undefined
            }
          />
        ) : (
          <div className="space-y-2">
            {payments?.content.map((payment) => (
              <Card key={payment.id}>
                <CardContent className="py-3 px-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        <CurrencyAmount amount={payment.amount} currency={payment.currency} />
                      </p>
                      {payment.description && (
                        <p className="text-xs text-muted-foreground">{payment.description}</p>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(payment.paidAt), 'dd/MM/yyyy')}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Payment dialog (reused) */}
        <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('payments.newPayment')}</DialogTitle>
            </DialogHeader>
            <Form {...paymentForm}>
              <form onSubmit={paymentForm.handleSubmit((v) => doPayment(v))} className="space-y-4">
                <FormField
                  control={paymentForm.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('common.amount')}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          {...field}
                          value={field.value ?? ''}
                          onChange={(e) => field.onChange(parseFloat(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={paymentForm.control}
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
                          {CURRENCIES.map((c) => (
                            <SelectItem key={c} value={c}>{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={paymentForm.control}
                  name="paidAt"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('common.date')}</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={paymentForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('common.description')} ({t('common.optional')})</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setPaymentOpen(false)}>
                    {t('common.cancel')}
                  </Button>
                  <Button type="submit" disabled={recordingPayment}>
                    {recordingPayment ? t('common.saving') : t('payments.newPayment')}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  const totalInstallmentsCount = isInstallmentParent
    ? (creditInstallments?.length ?? 0)
    : (recurringInstallments?.length ?? 0)

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={() => navigate('/app/debts')} className="shrink-0 mt-0.5" aria-label={t('common.back')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{t('common.back')}</TooltipContent>
        </Tooltip>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="text-xl font-bold text-foreground truncate">{debt.description}</h1>
            {debt.installmentNumber && (
              <Badge variant="secondary">
                {t('debts.installmentN', { n: debt.installmentNumber })}
              </Badge>
            )}
            {isRecurringParent && (
              <Badge variant="outline" className="gap-1">
                <Repeat className="h-3 w-3" />
                {t('debts.recurringConfig')}
              </Badge>
            )}
            {isInstallmentParent && (
              <Badge variant="outline" className="gap-1 border-purple-300 bg-purple-50 text-purple-700">
                {t('debts.installmentsConfig')}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <DebtStatusBadge status={debt.status} />
            {isCreditor && (
              <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
                {t('debts.youAreCreditor')}
              </Badge>
            )}
            {isDebtor && (
              <Badge variant="outline" className="text-red-600 border-red-200 bg-red-50 dark:bg-red-950 dark:border-red-800">
                {t('debts.youAreDebtor')}
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          onClick={() => setPaymentOpen(true)}
          disabled={debt.status === 'PAGADA' || debt.archived || isInstallmentParent}
          title={isInstallmentParent ? t('debts.paymentsOnInstallmentsOnly') : undefined}
        >
          <Plus className="h-4 w-4" />
          {t('payments.newPayment')}
        </Button>
        {canEdit && (
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" />
            {t('common.edit')}
          </Button>
        )}
        {canSendInvitation && !debt.archived && (
          <Button variant="outline" size="sm" onClick={() => doSendInvitation()} disabled={sendingInvitation}>
            <Share2 className="h-4 w-4" />
            {t('debts.shareWithLinkedUser')}
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setArchiveOpen(true)}
          disabled={debt.archived}
          className="text-destructive border-destructive/30 hover:bg-destructive/10"
        >
          <Archive className="h-4 w-4" />
          {t('debts.archiveDebt')}
        </Button>
      </div>

      {/* Payment progress */}
      {debt.originalAmount > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{t('debts.paidAmount')}</span>
            <span>
              <CurrencyAmount amount={paid} currency={debt.settlementCurrency} />
              {' / '}
              <CurrencyAmount amount={debt.originalAmount} currency={debt.originalCurrency} />
            </span>
          </div>
          <Progress value={paidPct} className="h-2" />
        </div>
      )}

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="overview">{t('common.details')}</TabsTrigger>
          <TabsTrigger value="payments">
            {t('payments.title')}
            {(payments?.content.length ?? 0) > 0 && (
              <Badge variant="secondary" className="ml-1.5 h-4 text-xs px-1">
                {payments?.content.length}
              </Badge>
            )}
          </TabsTrigger>
          {showInstallmentsTab && (
            <TabsTrigger value="installments">
              {t('debts.installments')}
              {totalInstallmentsCount > 0 && (
                <Badge variant="secondary" className="ml-1.5 h-4 text-xs px-1">
                  {totalInstallmentsCount}
                </Badge>
              )}
            </TabsTrigger>
          )}
          <TabsTrigger value="audit">{t('common.history')}</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Amounts card */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-1.5 text-muted-foreground">
                  <TrendingUp className="h-4 w-4" />
                  {t('debts.originalAmount')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('debts.originalAmount')}</span>
                  <CurrencyAmount
                    amount={debt.originalAmount}
                    currency={debt.originalCurrency}
                    className="font-semibold"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('debts.paidAmount')}</span>
                  <CurrencyAmount
                    amount={paid}
                    currency={debt.settlementCurrency}
                    className="font-semibold text-green-600"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('debts.balance')}</span>
                  <CurrencyAmount
                    amount={debt.balance}
                    currency={debt.settlementCurrency}
                    className="font-semibold text-primary"
                  />
                </div>
                {debt.accruedInterest > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">{t('debts.interestConfig')}</span>
                    <CurrencyAmount
                      amount={debt.accruedInterest}
                      currency={debt.settlementCurrency}
                      className="font-semibold text-yellow-600"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Participants card */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-1.5 text-muted-foreground">
                  <Users className="h-4 w-4" />
                  {t('common.details')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('debts.creditor')}</span>
                  <ParticipantName
                    userId={debt.creditorUserId}
                    contactId={debt.creditorContactId}
                    fallback={t('debts.noCreditor')}
                    name={debt.creditorName}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('debts.debtor')}</span>
                  <ParticipantName
                    userId={debt.debtorUserId}
                    contactId={debt.debtorContactId}
                    fallback={t('debts.noDebtor')}
                    name={debt.debtorName}
                  />
                </div>
                {debt.dueDate && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">{t('debts.dueDate')}</span>
                    <span className="text-sm font-medium">
                      {format(new Date(debt.dueDate), 'dd/MM/yyyy')}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('common.currency')}</span>
                  <span className="text-sm font-medium">
                    {debt.originalCurrency}
                    {debt.settlementCurrency !== debt.originalCurrency
                      ? ` → ${debt.settlementCurrency}`
                      : ''}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Interest info */}
          {debt.interestConfig?.interestEnabled && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t('debts.interestConfig')}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.interest.rate')}</p>
                  <p className="font-medium">{debt.interestConfig.rate}%</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.interest.type')}</p>
                  <p className="font-medium">
                    {debt.interestConfig.interestType
                      ? t(`debts.interest.${debt.interestConfig.interestType}`)
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.interest.frequency')}</p>
                  <p className="font-medium">
                    {debt.interestConfig.accrualFrequency
                      ? t(`debts.interest.${debt.interestConfig.accrualFrequency}`)
                      : '-'}
                  </p>
                </div>
                {debt.interestConfig.startDate && (
                  <div>
                    <p className="text-xs text-muted-foreground">{t('debts.interest.startDate')}</p>
                    <p className="font-medium">
                      {format(new Date(debt.interestConfig.startDate), 'dd/MM/yyyy')}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Recurring info */}
          {isRecurringParent && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
                  <Repeat className="h-4 w-4" />
                  {t('debts.recurringConfig')}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.recurring.frequency')}</p>
                  <p className="font-medium">
                    {debt.recurringConfig?.frequency
                      ? t(`debts.recurring.${debt.recurringConfig.frequency}`)
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.recurring.interval')}</p>
                  <p className="font-medium">{debt.recurringConfig?.intervalValue ?? '-'}</p>
                </div>
                {debt.recurringConfig?.endDate && (
                  <div>
                    <p className="text-xs text-muted-foreground">{t('debts.recurring.endDate')}</p>
                    <p className="font-medium">
                      {format(new Date(debt.recurringConfig.endDate), 'dd/MM/yyyy')}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Installment (credit card) summary */}
          {isInstallmentParent && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t('debts.installmentsConfig')}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.installmentsCount')}</p>
                  <p className="font-medium">{debt.installmentCount}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.activeTotal')}</p>
                  <p className="font-medium text-green-600">
                    {creditInstallments?.filter(i => i.status === 'ACTIVA' || i.status === 'PARCIALMENTE_PAGADA' || i.status === 'VENCIDA').length ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.futureTotal')}</p>
                  <p className="font-medium text-purple-600">
                    {creditInstallments?.filter(i => i.status === 'FUTURA').length ?? 0}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Payments */}
        <TabsContent value="payments" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">{t('payments.title')}</h2>
            <Button
              size="sm"
              onClick={() => setPaymentOpen(true)}
              disabled={debt.status === 'PAGADA' || debt.archived || isInstallmentParent}
              title={isInstallmentParent ? t('debts.paymentsOnInstallmentsOnly') : undefined}
            >
              <Plus className="h-4 w-4" />
              {t('payments.newPayment')}
            </Button>
          </div>

          {isInstallmentParent && (
            <p className="text-sm text-muted-foreground mb-3">
              {t('debts.paymentsOnInstallmentsOnly')}
            </p>
          )}

          {loadingPayments ? (
            <ListSkeleton rows={4} />
          ) : (payments?.content.length ?? 0) === 0 ? (
            <EmptyState
              title={t('payments.noPayments')}
              action={
                debt.status !== 'PAGADA' && !debt.archived && !isInstallmentParent
                  ? { label: t('payments.newPayment'), onClick: () => setPaymentOpen(true) }
                  : undefined
              }
            />
          ) : (
            <div className="space-y-2">
              {payments?.content.map((payment) => (
                <Card key={payment.id}>
                  <CardContent className="flex items-center justify-between py-3 px-4">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium">
                          {payment.description ?? t('payments.titleSingular')}
                        </p>
                        {payment.hasAttachment && (
                          <Paperclip className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(payment.paidAt), 'dd/MM/yyyy')}
                      </p>
                    </div>
                    <CurrencyAmount
                      amount={payment.amount}
                      currency={payment.currency}
                      className="font-semibold text-green-600"
                    />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Installments */}
        {showInstallmentsTab && (
          <TabsContent value="installments" className="mt-4">
            <h2 className="text-lg font-semibold mb-4">{t('debts.installments')}</h2>
            {loadingInstallments ? (
              <ListSkeleton rows={6} />
            ) : isInstallmentParent ? (
              (creditInstallments?.length ?? 0) === 0 ? (
                <EmptyState title={t('debts.noInstallments')} />
              ) : (
                <div className="space-y-2">
                  {creditInstallments?.map((inst) => {
                    const canEditInst = ['FUTURA', 'ACTIVA', 'PARCIALMENTE_PAGADA', 'VENCIDA'].includes(inst.status)
                    return (
                      <Card
                        key={inst.id}
                        className="cursor-pointer hover:bg-muted/50 transition-colors"
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/app/debts/${inst.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            navigate(`/app/debts/${inst.id}`)
                          }
                        }}
                      >
                        <CardContent className="flex items-center gap-4 py-3 px-4">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-foreground">
                              {t('debts.installmentN', { n: inst.number })}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <DebtStatusBadge status={inst.status} />
                              {inst.closingDate && (
                                <span className="text-xs text-muted-foreground">
                                  {t('debts.closingDate')}: {format(new Date(inst.closingDate), 'dd/MM/yyyy')}
                                </span>
                              )}
                              {inst.dueDate && (
                                <span className="text-xs text-muted-foreground">
                                  {t('debts.dueDate')}: {format(new Date(inst.dueDate), 'dd/MM/yyyy')}
                                </span>
                              )}
                              {inst.amountPaid > 0 && (
                                <span className="text-xs text-green-600">
                                  {t('debts.paidAmount')}: <CurrencyAmount amount={inst.amountPaid} currency={inst.currency} />
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <CurrencyAmount
                              amount={inst.amount}
                              currency={inst.currency}
                              className="font-semibold"
                            />
                            {canEditInst && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={(e) => { e.stopPropagation(); setEditingInstallment(inst.id) }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )
            ) : (
              (recurringInstallments?.length ?? 0) === 0 ? (
                <EmptyState title={t('debts.noInstallments')} />
              ) : (
                <div className="space-y-2">
                  {recurringInstallments?.map((inst) => (
                    <Card
                      key={inst.id}
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/app/debts/${inst.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          navigate(`/app/debts/${inst.id}`)
                        }
                      }}
                    >
                      <CardContent className="flex items-center gap-4 py-3 px-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground">
                            {t('debts.installmentN', { n: inst.installmentNumber })}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <DebtStatusBadge status={inst.status} />
                            {inst.dueDate && (
                              <span className="text-xs text-muted-foreground">
                                {t('debts.dueDate')}: {format(new Date(inst.dueDate), 'dd/MM/yyyy')}
                              </span>
                            )}
                          </div>
                        </div>
                        <CurrencyAmount
                          amount={inst.originalAmount}
                          currency={inst.originalCurrency}
                          className="font-semibold shrink-0"
                        />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )
            )}
          </TabsContent>
        )}

        {/* Audit */}
        <TabsContent value="audit" className="mt-4">
          <h2 className="text-lg font-semibold mb-4">{t('common.history')}</h2>
          {loadingAudit ? (
            <ListSkeleton rows={6} />
          ) : (auditLog?.content.length ?? 0) === 0 ? (
            <EmptyState title={t('common.noData')} />
          ) : (
            <div className="space-y-2">
              {auditLog?.content.map((log) => (
                <Card key={log.id}>
                  <CardContent className="py-3 px-4">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                          {log.action}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {log.actorName ?? t('common.unknown')}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm')}
                      </span>
                    </div>
                    {log.fieldName && (
                      <p className="text-sm text-foreground">
                        <span className="font-medium">{log.fieldName}:</span>{' '}
                        <span className="text-muted-foreground line-through">{log.oldValue}</span>{' '}
                        → <span>{log.newValue}</span>
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

      </Tabs>

      {/* Edit Debt Dialog */}
      {debt && canEdit && (
        <EditDebtDialog open={editOpen} onOpenChange={setEditOpen} debt={debt} />
      )}

      {/* Edit Installment Dialog */}
      {debt && editingInstallment && (() => {
        const inst = creditInstallments?.find(i => i.id === editingInstallment)
        return inst ? (
          <EditInstallmentDialog
            open={!!editingInstallment}
            onOpenChange={(v) => { if (!v) setEditingInstallment(null) }}
            installment={inst}
            parentDescription={debt.description}
            parentDebtId={debt.id}
          />
        ) : null
      })()}

      {/* Confirm Archive */}
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={t('debts.confirmArchive')}
        description={t('debts.confirmArchiveMessage')}
        confirmLabel={t('debts.archiveDebt')}
        onConfirm={() => doArchive()}
        destructive
        loading={archiving}
      />

      {/* Add Payment Dialog */}
      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('payments.newPayment')}</DialogTitle>
          </DialogHeader>
          <Form {...paymentForm}>
            <form
              onSubmit={paymentForm.handleSubmit((v) => doPayment(v))}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  control={paymentForm.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('payments.amount')}</FormLabel>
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
                <FormField
                  control={paymentForm.control}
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
              <FormField
                control={paymentForm.control}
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
                control={paymentForm.control}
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
              <FormField
                control={paymentForm.control}
                name="exchangeRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('payments.exchangeRate')} ({t('common.optional')})
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.0001"
                        placeholder="1.0"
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
              <FormItem>
                <FormLabel>{t('attachments.uploadReceipt')} ({t('common.optional')})</FormLabel>
                <FormControl>
                  <Input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setPaymentFile(e.target.files?.[0] ?? null)}
                  />
                </FormControl>
                {paymentFile && (
                  <p className="text-xs text-muted-foreground truncate">{paymentFile.name}</p>
                )}
              </FormItem>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setPaymentOpen(false); setPaymentFile(null) }}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={recordingPayment}>
                  {recordingPayment ? t('common.saving') : t('payments.confirmRecord')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

    </div>
  )
}
