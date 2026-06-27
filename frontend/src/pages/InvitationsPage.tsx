import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Send, Inbox, UserCheck, FileText } from 'lucide-react'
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
  PENDIENTE: 'border-orange-300 bg-orange-100 text-orange-700',
  ACEPTADA: 'border-green-300 bg-green-100 text-green-700',
  RECHAZADA: 'border-red-300 bg-red-100 text-red-700',
  CANCELADA: 'border-gray-300 bg-gray-100 text-gray-500',
  EXPIRADA: 'border-gray-300 bg-gray-100 text-gray-500',
}

function InvitationStatusBadge({ status }: { status: InvitationDto['status'] }) {
  const { t } = useTranslation()
  return (
    <Badge
      variant="outline"
      className={cn(STATUS_COLORS[status] ?? 'border-gray-300 bg-gray-100 text-gray-500')}
    >
      {t(`invitations.statusLabels.${status}`)}
    </Badge>
  )
}

function InvitationTypeBadge({ type }: { type: InvitationDto['type'] }) {
  const { t } = useTranslation()
  return (
    <Badge variant="secondary" className="text-xs shrink-0 flex items-center gap-1">
      {type === 'CONTACT'
        ? <><UserCheck className="h-3 w-3" />{t('invitations.typeContact')}</>
        : <><FileText className="h-3 w-3" />{t('invitations.typeDebt')}</>
      }
    </Badge>
  )
}

export default function InvitationsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const { data: sent, isLoading: loadingSent } = useQuery({
    queryKey: ['invitations', 'sent'],
    queryFn: () => listSent(),
  })

  const { data: received, isLoading: loadingReceived } = useQuery({
    queryKey: ['invitations', 'received'],
    queryFn: () => listReceived(),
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
          ) : (received?.content.length ?? 0) === 0 ? (
            <EmptyState icon={Inbox} title={t('invitations.noReceived')} className="py-6" />
          ) : (
            <div className="space-y-3">
              {received?.content.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col gap-2 p-3 rounded-lg border border-border"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <InvitationTypeBadge type={inv.type} />
                        <span className="text-sm font-medium text-foreground">
                          {inv.invitedEmail ?? t('invitations.unknownSender')}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t('invitations.expiresAt')}:{' '}
                        {format(new Date(inv.expiresAt), 'dd/MM/yyyy')}
                      </p>
                    </div>
                    <InvitationStatusBadge status={inv.status} />
                  </div>
                  {inv.status === 'PENDIENTE' && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => doAccept(inv.token)}
                        disabled={accepting || declining}
                      >
                        {t('invitations.accept')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => doDecline(inv.token)}
                        disabled={accepting || declining}
                      >
                        {t('invitations.decline')}
                      </Button>
                    </div>
                  )}
                </div>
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
          ) : (sent?.content.length ?? 0) === 0 ? (
            <EmptyState icon={Send} title={t('invitations.noSent')} className="py-6" />
          ) : (
            <div className="space-y-3">
              {sent?.content.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col gap-2 p-3 rounded-lg border border-border"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <InvitationTypeBadge type={inv.type} />
                        <span className="text-sm font-medium text-foreground">
                          {inv.invitedEmail ?? t('invitations.unknownRecipient')}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t('invitations.expiresAt')}:{' '}
                        {format(new Date(inv.expiresAt), 'dd/MM/yyyy')}
                      </p>
                    </div>
                    <InvitationStatusBadge status={inv.status} />
                  </div>
                  {inv.status === 'PENDIENTE' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="self-start"
                      onClick={() => doCancel(inv.id)}
                      disabled={cancelling}
                    >
                      {t('invitations.cancel')}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
