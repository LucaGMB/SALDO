import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Plus,
  Landmark,
  Wallet,
  CreditCard,
  Banknote,
  MoreHorizontal,
  Pencil,
  Trash2,
  ShieldCheck,
  Loader2,
} from 'lucide-react'
import { listAccounts, deleteAccount, reconcileAccount } from '@/api/accounts'
import { listCards } from '@/api/cards'
import type { AccountDto, AccountType } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CreateAccountDialog } from './CreateAccountDialog'
import { toast } from '@/hooks/useToast'
import { Link } from 'react-router-dom'

function getAccountTypeIcon(type: AccountType) {
  switch (type) {
    case 'CASH':
      return Banknote
    case 'BANK':
      return Landmark
    case 'DIGITAL_WALLET':
      return Wallet
    case 'BROKER':
    case 'CRYPTO':
      return Landmark
    default:
      return Wallet
  }
}

export default function AccountsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<AccountDto | null>(null)

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => listAccounts(false),
  })

  const { data: cards = [] } = useQuery({
    queryKey: ['cards'],
    queryFn: listCards,
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      toast({ title: t('common.delete') })
      void queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  const reconcileMutation = useMutation({
    mutationFn: (id: string) => reconcileAccount(id, false),
    onSuccess: (res) => {
      if (res.inSync) {
        toast({ title: t('accounts.reconcileInSync') })
      } else {
        toast({
          title: t('accounts.reconcileDrift', { diff: res.difference }),
          variant: 'destructive',
        })
        void queryClient.invalidateQueries({ queryKey: ['accounts'] })
      }
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  const totalsByCurrency = useMemo(() => {
    const totals: Record<string, number> = {}
    for (const acc of accounts) {
      if (!acc.includeInNetWorth) continue
      totals[acc.currency] = (totals[acc.currency] ?? 0) + acc.currentBalance
    }
    return totals
  }, [accounts])

  function handleEdit(acc: AccountDto) {
    setEditingAccount(acc)
    setDialogOpen(true)
  }

  function handleDelete(id: string) {
    if (window.confirm(t('accounts.deleteConfirm'))) {
      deleteMutation.mutate(id)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t('accounts.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('accounts.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/app/settings/cards">
              <CreditCard className="mr-2 h-4 w-4" />
              {t('settings.cardsTitle')} ({cards.length})
            </Link>
          </Button>
          <Button
            onClick={() => {
              setEditingAccount(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            {t('accounts.newAccount')}
          </Button>
        </div>
      </div>

      {/* Totals Banner */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Object.entries(totalsByCurrency).length === 0 ? (
          <Card className="col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">{t('accounts.totalBalance')}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                <CurrencyAmount amount={0} currency="ARS" />
              </p>
            </CardContent>
          </Card>
        ) : (
          Object.entries(totalsByCurrency).map(([currency, total]) => (
            <Card key={currency}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">
                  {t('accounts.totalBalance')} ({currency})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-foreground">
                  <CurrencyAmount amount={total} currency={currency} />
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Account Cards Grid */}
      {accounts.length === 0 && !isLoading ? (
        <Card className="text-center p-8">
          <CardContent className="space-y-3">
            <Wallet className="h-12 w-12 mx-auto text-muted-foreground/60" />
            <h3 className="text-lg font-semibold">{t('accounts.empty')}</h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">{t('accounts.emptySubtitle')}</p>
            <Button
              onClick={() => {
                setEditingAccount(null)
                setDialogOpen(true)
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('accounts.newAccount')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((acc) => {
            const Icon = getAccountTypeIcon(acc.type)
            return (
              <Card key={acc.id} className="relative overflow-hidden border">
                <div
                  className="absolute top-0 left-0 right-0 h-1.5"
                  style={{ backgroundColor: acc.color || '#3B82F6' }}
                />
                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                  <div className="flex items-center gap-2">
                    <div
                      className="p-2 rounded-lg text-white"
                      style={{ backgroundColor: acc.color || '#3B82F6' }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">{acc.name}</CardTitle>
                      <p className="text-xs text-muted-foreground">{t(`accounts.types.${acc.type}`)}</p>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        disabled={reconcileMutation.isPending && reconcileMutation.variables === acc.id}
                        onClick={() => reconcileMutation.mutate(acc.id)}
                      >
                        {reconcileMutation.isPending && reconcileMutation.variables === acc.id ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="mr-2 h-4 w-4" />
                        )}
                        {reconcileMutation.isPending && reconcileMutation.variables === acc.id
                          ? t('accounts.reconciling')
                          : t('accounts.reconcile')}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleEdit(acc)}>
                        <Pencil className="mr-2 h-4 w-4" />
                        {t('common.edit')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => handleDelete(acc.id)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        {t('common.delete')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardHeader>
                <CardContent>
                  <div className="mt-2">
                    <p className="text-xs text-muted-foreground">{t('accounts.currentBalance')}</p>
                    <p className="text-2xl font-bold tracking-tight">
                      <CurrencyAmount amount={acc.currentBalance} currency={acc.currency} />
                    </p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <CreateAccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        accountToEdit={editingAccount}
      />
    </div>
  )
}
