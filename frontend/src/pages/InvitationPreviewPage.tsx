import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getPreview, acceptInvitation, declineInvitation } from '@/api/invitations'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { DebtStatusBadge } from '@/components/DebtStatusBadge'

export default function InvitationPreviewPage() {
  const { t } = useTranslation()
  const { token } = useParams<{ token: string }>()
  const { isAuthenticated } = useAuthStore()
  const queryClient = useQueryClient()

  const { data: invitation, isLoading, isError } = useQuery({
    queryKey: ['invitations', 'preview', token],
    queryFn: () => getPreview(token!),
    enabled: !!token,
  })

  const { mutate: doAccept, isPending: accepting } = useMutation({
    mutationFn: () => acceptInvitation(token!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
    },
  })

  const { mutate: doDecline, isPending: declining } = useMutation({
    mutationFn: () => declineInvitation(token!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] })
    },
  })

  if (isLoading) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (isError || !invitation) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
        <Card className="w-full max-w-sm text-center">
          <CardContent className="pt-6">
            <p className="text-muted-foreground">{t('errors.notFound')}</p>
            <Button asChild className="mt-4">
              <Link to="/">{t('errors.goHome')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle>{t('invitations.preview.title')}</CardTitle>
          <CardDescription>{t('invitations.preview.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {invitation.debtId ? (
            <div className="rounded-lg bg-muted p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t('invitations.debt')}</span>
                <span className="text-sm font-medium">{invitation.debtId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t('common.status')}</span>
                <DebtStatusBadge status="PENDIENTE" />
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-muted p-4 text-center">
              <p className="text-sm text-muted-foreground">{t('invitations.preview.joinDescription')}</p>
            </div>
          )}

          {isAuthenticated ? (
            invitation.status === 'PENDIENTE' ? (
              <div className="flex gap-3">
                <Button
                  className="flex-1"
                  onClick={() => doAccept()}
                  disabled={accepting || declining}
                >
                  {accepting ? t('common.saving') : t('invitations.accept')}
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => doDecline()}
                  disabled={accepting || declining}
                >
                  {declining ? t('common.saving') : t('invitations.decline')}
                </Button>
              </div>
            ) : (
              <div className="text-center">
                <DebtStatusBadge status="ACTIVA" />
                <p className="text-sm text-muted-foreground mt-2">
                  {t(`invitations.statusLabels.${invitation.status}`)}
                </p>
              </div>
            )
          ) : (
            <div className="text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                {t('invitations.preview.loginRequired')}
              </p>
              <Button asChild className="w-full">
                <Link to={`/login?redirect=/invitations/preview/${token}`}>
                  {t('auth.login')}
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

