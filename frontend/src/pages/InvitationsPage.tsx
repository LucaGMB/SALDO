import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Send, Link as LinkIcon } from 'lucide-react'
import { listSent, cancelInvitation } from '@/api/invitations'
import type { InvitationDto } from '@/types/api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ListSkeleton } from '@/components/LoadingSkeleton'
import { EmptyState } from '@/components/EmptyState'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { useState } from 'react'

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
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const { data: sent, isLoading: loadingSent } = useQuery({
    queryKey: ['invitations', 'sent'],
    queryFn: () => listSent(),
  })

  const { mutate: doCancel, isPending: cancelling } = useMutation({
    mutationFn: (id: string) => cancelInvitation(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
    },
  })

  async function copyLink(token: string, id: string) {
    const link = `${window.location.origin}/invitations/preview/${token}`
    try {
      await navigator.clipboard.writeText(link)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      // fallback
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">{t('invitations.title')}</h1>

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
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-foreground">
                          {inv.invitedEmail ?? `Link`}
                        </span>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => copyLink(inv.token, inv.id)}
                              aria-label="Copiar link"
                            >
                              <LinkIcon className="h-3.5 w-3.5" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">
                            {copiedId === inv.id ? 'Copiado' : 'Copiar link'}
                          </TooltipContent>
                        </Tooltip>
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
