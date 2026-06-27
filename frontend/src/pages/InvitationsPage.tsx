import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Mail, Send } from 'lucide-react'
import { listSent, listReceived, acceptInvitation, declineInvitation, cancelInvitation } from '@/api/invitations'
import type { InvitationDto } from '@/types/api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'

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

  const { mutate: doAccept, isPending: accepting } = useMutation({
    mutationFn: (token: string) => acceptInvitation(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
    },
  })

  const { mutate: doDecline, isPending: declining } = useMutation({
    mutationFn: (token: string) => declineInvitation(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
    },
  })

  const { mutate: doCancel, isPending: cancelling } = useMutation({
    mutationFn: (id: string) => cancelInvitation(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
    },
  })

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">{t('invitations.title')}</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Received */}
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 pb-3">
            <Mail className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">{t('invitations.received')}</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingReceived ? (
              <ListSkeleton rows={3} />
            ) : (received?.content.length ?? 0) === 0 ? (
              <EmptyState icon={Mail} title={t('invitations.noReceived')} className="py-6" />
            ) : (
              <div className="space-y-3">
                {received?.content.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-col gap-2 p-3 rounded-lg border border-border"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {t('invitations.debt')}: {inv.debtId}
                        </p>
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

        {/* Sent */}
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
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {inv.invitedEmail ?? t('invitations.linkOnly')}
                        </p>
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
    </div>
  )
}
