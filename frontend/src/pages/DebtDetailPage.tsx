import { useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  ArrowLeft, Archive, Trash2, Plus, Mail, TrendingUp, Users, Repeat, Upload, FileText,
} from 'lucide-react'
import { getDebt, archiveDebt, deleteDebt, listDebts } from '@/api/debts'
import { listPayments, recordPayment } from '@/api/payments'
import { getAuditLog } from '@/api/audit'
import { createInvitation } from '@/api/invitations'
import {
  listAttachments, uploadAttachment, deleteAttachment, getDownloadUrl,
} from '@/api/attachments'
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
}: {
  userId: string | null
  contactId: string | null
  fallback: string
}) {
  const { user } = useAuthStore()

  const { data: contact } = useQuery({
    queryKey: ['contacts', contactId],
    queryFn: () => getContact(contactId!),
    enabled: !!contactId,
  })

  if (userId && userId === user?.id) return <span className="font-medium">{user.displayName || user.email}</span>
  if (contact) return <span className="font-medium">{contact.firstName} {contact.lastName}</span>
  return <span className="text-muted-foreground">{fallback}</span>
}

export default function DebtDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteLink, setInviteLink] = useState<string | null>(null)

  const { data: debt, isLoading } = useQuery({
    queryKey: ['debts', id],
    queryFn: () => getDebt(id!),
    enabled: !!id,
  })

  const { data: payments, isLoading: loadingPayments } = useQuery({
    queryKey: ['payments', id],
    queryFn: () => listPayments(id!),
    enabled: !!id,
  })

  const { data: auditLog, isLoading: loadingAudit } = useQuery({
    queryKey: ['audit', id],
    queryFn: () => getAuditLog('DEBT', id!),
    enabled: !!id,
  })

  const { data: attachmentsList, isLoading: loadingAttachments } = useQuery({
    queryKey: ['attachments', id],
    queryFn: () => listAttachments(id!),
    enabled: !!id,
  })

  const { mutate: doUpload, isPending: uploading } = useMutation({
    mutationFn: ({ debtId, file }: { debtId: string; file: File }) => uploadAttachment(debtId, file),
    onSuccess: () => {
      toast({ title: t('attachments.uploadSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['attachments', id] })
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  const { mutate: doDeleteAttachment, isPending: deletingAttachment } = useMutation({
    mutationFn: (attachmentId: string) => deleteAttachment(attachmentId),
    onSuccess: () => {
      toast({ title: t('attachments.deleteSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['attachments', id] })
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  const { data: installments, isLoading: loadingInstallments } = useQuery({
    queryKey: ['debts', 'installments-of', id],
    queryFn: async () => {
      const response = await listDebts({ size: 200 })
      return response.content
        .filter((d) => d.parentDebtId === id)
        .sort((a, b) => (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0))
    },
    enabled: !!id && !!debt?.recurringConfig?.recurringEnabled,
  })

  const { mutate: doDelete, isPending: deleting } = useMutation({
    mutationFn: () => deleteDebt(id!),
    onSuccess: () => {
      toast({ title: t('debts.deleteSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      navigate('/app/debts', { replace: true })
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  const { mutate: doArchive, isPending: archiving } = useMutation({
    mutationFn: () => archiveDebt(id!),
    onSuccess: () => {
      toast({ title: t('debts.archiveSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      void queryClient.invalidateQueries({ queryKey: ['debts', id] })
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
    mutationFn: (values: PaymentFormValues) =>
      recordPayment(id!, {
        amount: values.amount,
        currency: values.currency,
        paidAt: values.paidAt,
        description: values.description ?? null,
        exchangeRate: values.exchangeRate ?? null,
      }),
    onSuccess: () => {
      toast({ title: t('payments.createSuccess') })
      void queryClient.invalidateQueries({ queryKey: ['payments', id] })
      void queryClient.invalidateQueries({ queryKey: ['debts', id] })
      void queryClient.invalidateQueries({ queryKey: ['debts'] })
      paymentForm.reset({
        currency: debt?.originalCurrency ?? 'ARS',
        paidAt: new Date().toISOString().split('T')[0],
      })
      setPaymentOpen(false)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  const { mutate: doGenerateLink, isPending: generatingLink } = useMutation({
    mutationFn: () => createInvitation({ debtId: id! }),
    onSuccess: (invitation) => {
      const link = `${window.location.origin}/invitations/preview/${invitation.token}`
      setInviteLink(link)
    },
    onError: () => toast({ title: t('errors.generic'), variant: 'destructive' }),
  })

  const copyLink = useCallback(async () => {
    if (inviteLink) {
      try {
        await navigator.clipboard.writeText(inviteLink)
        toast({ title: 'Link copiado' })
      } catch {
        toast({ title: t('errors.generic'), variant: 'destructive' })
      }
    }
  }, [inviteLink, t])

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

  const isCreditor = debt.creditorUserId === user?.id
  const isDebtor = debt.debtorUserId === user?.id
  const isRecurring = debt.recurringConfig?.recurringEnabled
  const isParentDebt = isRecurring && !debt.parentDebtId

  const paid = debt.originalAmount - debt.balance
  const paidPct = debt.originalAmount > 0 ? Math.min(100, (paid / debt.originalAmount) * 100) : 0

  const totalInstallmentsCount = installments?.length ?? 0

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
            {isParentDebt && (
              <Badge variant="outline" className="gap-1">
                <Repeat className="h-3 w-3" />
                {t('debts.recurringConfig')}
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
        <Button size="sm" onClick={() => setPaymentOpen(true)} disabled={debt.status === 'PAGADA' || debt.archived}>
          <Plus className="h-4 w-4" />
          {t('payments.newPayment')}
        </Button>
        <Button variant="outline" size="sm" onClick={() => setInviteOpen(true)}>
          <Mail className="h-4 w-4" />
          {t('invitations.newInvitation')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setArchiveOpen(true)}
          disabled={debt.archived}
        >
          <Archive className="h-4 w-4" />
          {t('debts.archiveDebt')}
        </Button>
        <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
          <Trash2 className="h-4 w-4" />
          {t('debts.deleteDebt')}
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
          {isParentDebt && (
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
          <TabsTrigger value="attachments">
            {t('attachments.title')}
            {(attachmentsList?.length ?? 0) > 0 && (
              <Badge variant="secondary" className="ml-1.5 h-4 text-xs px-1">
                {attachmentsList?.length}
              </Badge>
            )}
          </TabsTrigger>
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
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t('debts.debtor')}</span>
                  <ParticipantName
                    userId={debt.debtorUserId}
                    contactId={debt.debtorContactId}
                    fallback={t('debts.noDebtor')}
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
          {isRecurring && (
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
                    {debt.recurringConfig.frequency
                      ? t(`debts.recurring.${debt.recurringConfig.frequency}`)
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{t('debts.recurring.interval')}</p>
                  <p className="font-medium">{debt.recurringConfig.intervalValue ?? '-'}</p>
                </div>
                {debt.recurringConfig.endDate && (
                  <div>
                    <p className="text-xs text-muted-foreground">{t('debts.recurring.endDate')}</p>
                    <p className="font-medium">
                      {format(new Date(debt.recurringConfig.endDate), 'dd/MM/yyyy')}
                    </p>
                  </div>
                )}
                {isParentDebt && totalInstallmentsCount > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground">{t('debts.installments')}</p>
                    <p className="font-medium">{totalInstallmentsCount}</p>
                  </div>
                )}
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
              disabled={debt.status === 'PAGADA' || debt.archived}
            >
              <Plus className="h-4 w-4" />
              {t('payments.newPayment')}
            </Button>
          </div>

          {loadingPayments ? (
            <ListSkeleton rows={4} />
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
                  <CardContent className="flex items-center justify-between py-3 px-4">
                    <div>
                      <p className="text-sm font-medium">
                        {payment.description ?? t('payments.titleSingular')}
                      </p>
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
        {isParentDebt && (
          <TabsContent value="installments" className="mt-4">
            <h2 className="text-lg font-semibold mb-4">{t('debts.installments')}</h2>
            {loadingInstallments ? (
              <ListSkeleton rows={6} />
            ) : (installments?.length ?? 0) === 0 ? (
              <EmptyState title={t('debts.noInstallments')} />
            ) : (
              <div className="space-y-2">
                {installments?.map((inst) => (
                  <Card
                    key={inst.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => navigate(`/app/debts/${inst.id}`)}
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
                      <span className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                        {log.action}
                      </span>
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

        {/* Attachments */}
        <TabsContent value="attachments" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">{t('attachments.title')}</h2>
            <label className="cursor-pointer">
              <input
                type="file"
                className="hidden"
                accept="image/*,application/pdf"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file && id) doUpload({ debtId: id, file })
                  e.target.value = ''
                }}
              />
              <Button size="sm" asChild disabled={uploading}>
                <span>
                  <Upload className="h-4 w-4" />
                  {t('attachments.uploadReceipt')}
                </span>
              </Button>
            </label>
          </div>

          {loadingAttachments ? (
            <ListSkeleton rows={3} />
          ) : (attachmentsList?.length ?? 0) === 0 ? (
            <EmptyState title={t('attachments.noAttachments')} />
          ) : (
            <div className="space-y-2">
              {attachmentsList?.map((att) => (
                <Card key={att.id}>
                  <CardContent className="flex items-center justify-between py-3 px-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{att.fileName}</p>
                        <p className="text-xs text-muted-foreground">
                          {att.contentType} · {(att.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={async () => {
                              const url = await getDownloadUrl(att.id)
                              window.open(url, '_blank')
                            }}
                          >
                            <FileText className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t('common.download')}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            disabled={deletingAttachment}
                            onClick={() => doDeleteAttachment(att.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t('common.delete')}</TooltipContent>
                      </Tooltip>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t('debts.confirmDelete')}
        description={t('debts.confirmDeleteMessage')}
        confirmLabel={t('common.delete')}
        onConfirm={() => doDelete()}
        destructive
        loading={deleting}
      />

      {/* Confirm Archive */}
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={t('debts.confirmArchive')}
        description={t('debts.confirmArchiveMessage')}
        confirmLabel={t('debts.archiveDebt')}
        onConfirm={() => doArchive()}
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
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPaymentOpen(false)}>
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

      {/* Invite Dialog */}
      <Dialog open={inviteOpen} onOpenChange={(open) => { setInviteOpen(open); if (open) { setInviteLink(null); doGenerateLink(); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('invitations.newInvitation')}</DialogTitle>
          </DialogHeader>

          {generatingLink ? (
            <div className="flex items-center justify-center py-8">
              <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
            </div>
          ) : inviteLink ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Compartí este link con quien quieras invitar:</p>
              <div className="flex items-center gap-2">
                <Input readOnly value={inviteLink} className="flex-1 text-xs" />
                <Button size="sm" onClick={copyLink}>
                  Copiar
                </Button>
              </div>
              <DialogFooter>
                <Button type="button" onClick={() => setInviteOpen(false)}>
                  Listo
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <div className="flex items-center justify-center py-8">
              <Button disabled={generatingLink} onClick={() => doGenerateLink()}>
                {generatingLink ? t('common.loading') : 'Generar link'}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
