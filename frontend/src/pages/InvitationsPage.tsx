import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Send, Inbox, UserCheck, FileText, ArrowUpRight, ArrowDownLeft } from 'lucide-react'
import { listSent, listReceived, cancelInvitation, acceptInvitation, declineInvitation } from '@/api/invitations'
import type { InvitationDto } from '@/types/api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { toast } from '@/hooks/useToast'

const STATUS_COLORS: Record<string, string> = {
  PENDIENTE: 'border-orange-300 bg-orange-100 text-orange-700 dark:border-orange-700 dark:bg-orange-950 dark:text-orange-300',
  ACEPTADA: 'border-green-300 bg-green-100 text-green-700 dark:border-green-700 dark:bg-green-950 dark:text-green-300',
  RECHAZADA: 'border-red-300 bg-red-100 text-red-700 dark:border-red-700 dark:bg-red-950 dark:text-red-300',
  CANCELADA: 'border-gray-300 bg-gray-100 text-gray-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-400',
  EXPIRADA: 'border-gray-300 bg-gray-100 text-gray-500 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-400',
}

function InvitationStatusBadge({ status }: { status: InvitationDto['status'] }) {
  const { t } = useTranslation()
  return (
    <Badge variant="outline" className={cn(STATUS_COLORS[status] ?? 'border-gray-300 bg-gray-100 text-gray-500')}>
      {t(`invitations.statusLabels.${status}`)}
    </Badge>
  )
}

function ReceivedInvitationCard({
  inv,
  onAccept,
  onDecline,
  busy,
}: {
  inv: InvitationDto
  onAccept: () => void
  onDecline: () => void
  busy: boolean
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-3 p-4 rounded-lg border border-border">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="text-xs flex items-center gap-1 shrink-0">
              {inv.type === 'CONTACT'
                ? <><UserCheck className="h-3 w-3" />{t('invitations.typeContact')}</>
                : <><FileText className="h-3 w-3" />{t('invitations.typeDebt')}</>
              }
            </Badge>
            <InvitationStatusBadge status={inv.status} />
          </div>

          <p className="text-sm font-medium text-foreground">
            {t('invitations.from')}: <span className="font-semibold">{inv.invitedByName}</span>{' '}
            <span className="text-muted-foreground font-normal">({inv.invitedByEmail})</span>
          </p>

          {inv.type === 'CONTACT' && inv.contactName && (
            <p className="text-sm text-muted-foreground">
              {t('invitations.wantsToLink')}: <span className="text-foreground font-medium">{inv.contactName}</span>
            </p>
          )}

          {inv.type === 'DEBT' && (
            <div className="space-y-0.5">
              {inv.debtDescription && (
                <p className="text-sm text-foreground">
                  {inv.debtDescription}
                </p>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                {inv.debtAmount != null && inv.debtCurrency && (
                  <span className="text-sm font-semibold text-foreground">
                    {inv.debtCurrency} {inv.debtAmount.toLocaleString()}
                  </span>
                )}
                {inv.debtRole && (
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs flex items-center gap-1',
                      inv.debtRole === 'CREDITOR'
                        ? 'border-green-300 bg-green-50 text-green-700'
                        : 'border-red-300 bg-red-50 text-red-700'
                    )}
                  >
                    {inv.debtRole === 'CREDITOR'
                      ? <><ArrowDownLeft className="h-3 w-3" />{t('invitations.youAreCreditor')}</>
                      : <><ArrowUpRight className="h-3 w-3" />{t('invitations.youAreDebtor')}</>
                    }
                  </Badge>
                )}
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            {t('invitations.expiresAt')}: {format(new Date(inv.expiresAt), 'dd/MM/yyyy')}
          </p>
        </div>
      </div>

      {inv.status === 'PENDIENTE' && (
        <div className="flex gap-2">
          <Button size="sm" onClick={onAccept} disabled={busy}>
            {t('invitations.accept')}
          </Button>
          <Button size="sm" variant="outline" onClick={onDecline} disabled={busy}>
            {t('invitations.decline')}
          </Button>
        </div>
      )}
    </div>
  )
}

function SentInvitationCard({
  inv,
  onCancel,
  cancelling,
}: {
  inv: InvitationDto
  onCancel: () => void
  cancelling: boolean
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-2 p-4 rounded-lg border border-border">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="text-xs flex items-center gap-1 shrink-0">
              {inv.type === 'CONTACT'
                ? <><UserCheck className="h-3 w-3" />{t('invitations.typeContact')}</>
                : <><FileText className="h-3 w-3" />{t('invitations.typeDebt')}</>
              }
            </Badge>
            <InvitationStatusBadge status={inv.status} />
          </div>

          <p className="text-sm text-muted-foreground">
            {t('invitations.to')}: <span className="text-foreground font-medium">{inv.invitedEmail ?? t('invitations.unknownRecipient')}</span>
          </p>

          {inv.type === 'CONTACT' && inv.contactName && (
            <p className="text-sm text-muted-foreground">
              {t('invitations.contact')}: <span className="text-foreground">{inv.contactName}</span>
            </p>
          )}

          {inv.type === 'DEBT' && (
            <div className="flex items-center gap-2 flex-wrap">
              {inv.debtDescription && (
                <p className="text-sm text-foreground">{inv.debtDescription}</p>
              )}
              {inv.debtAmount != null && inv.debtCurrency && (
                <span className="text-sm font-semibold">
                  {inv.debtCurrency} {inv.debtAmount.toLocaleString()}
                </span>
              )}
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            {t('invitations.expiresAt')}: {format(new Date(inv.expiresAt), 'dd/MM/yyyy')}
          </p>
        </div>
      </div>

      {inv.status === 'PENDIENTE' && (
        <Button size="sm" variant="outline" className="self-start" onClick={onCancel} disabled={cancelling}>
          {t('invitations.cancel')}
        </Button>
      )}
    </div>
  )
}

export default function InvitationsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const { data: sent, isLoading: loadingSent, isError: sentError } = useQuery({
    queryKey: ['invitations', 'sent'],
    queryFn: () => listSent(),
    refetchInterval: 1000 * 30,
  })

  const { data: received, isLoading: loadingReceived, isError: receivedError } = useQuery({
    queryKey: ['invitations', 'received'],
    queryFn: () => listReceived(),
    refetchInterval: 1000 * 30,
  })

  const { mutate: doCancel, isPending: cancelling } = useMutation({
    mutationFn: (id: string) => cancelInvitation(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
    },
  })

  const { mutate: doAccept, isPending: accepting } = useMutation({
    mutationFn: (token: string) => acceptInvitation(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
      void queryClient.invalidateQueries({ queryKey: ['contacts'] })
      toast({ title: t('invitations.acceptSuccess') })
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  const { mutate: doDecline, isPending: declining } = useMutation({
    mutationFn: (token: string) => declineInvitation(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
      toast({ title: t('invitations.declineSuccess') })
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  const pendingCount = received?.content.filter(i => i.status === 'PENDIENTE').length ?? 0

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">{t('invitations.title')}</h1>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2 pb-3">
          <Inbox className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">{t('invitations.received')}</CardTitle>
          {pendingCount > 0 && (
            <Badge className="ml-auto bg-primary text-primary-foreground text-xs">
              {pendingCount}
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          {loadingReceived ? (
            <ListSkeleton rows={3} />
          ) : receivedError ? (
            <EmptyState icon={Inbox} title={t('errors.loadError')} className="py-6" />
          ) : (received?.content.length ?? 0) === 0 ? (
            <EmptyState icon={Inbox} title={t('invitations.noReceived')} className="py-6" />
          ) : (
            <div className="space-y-3">
              {received?.content.map((inv) => (
                <ReceivedInvitationCard
                  key={inv.id}
                  inv={inv}
                  onAccept={() => doAccept(inv.token)}
                  onDecline={() => doDecline(inv.token)}
                  busy={accepting || declining}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2 pb-3">
          <Send className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">{t('invitations.sent')}</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingSent ? (
            <ListSkeleton rows={3} />
          ) : sentError ? (
            <EmptyState icon={Send} title={t('errors.loadError')} className="py-6" />
          ) : (sent?.content.length ?? 0) === 0 ? (
            <EmptyState icon={Send} title={t('invitations.noSent')} className="py-6" />
          ) : (
            <div className="space-y-3">
              {sent?.content.map((inv) => (
                <SentInvitationCard
                  key={inv.id}
                  inv={inv}
                  onCancel={() => doCancel(inv.id)}
                  cancelling={cancelling}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
