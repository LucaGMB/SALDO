import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Plus, ArrowDownRight, ArrowUpRight, ArrowLeftRight, Trash2, Filter, Download } from 'lucide-react'
import { listMovements, getMovementStats, deleteMovement, exportMovementsCsv } from '@/api/movements'
import { listAccounts } from '@/api/accounts'
import { listCategories } from '@/api/categories'
import type { MovementType } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CurrencyAmount } from '@/components/CurrencyAmount'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CreateMovementDialog } from './CreateMovementDialog'
import { toast } from '@/hooks/useToast'
import { format } from 'date-fns'
import { parseLocalDate } from '@/lib/utils'

export default function MovementsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [selectedType, setSelectedType] = useState<string>('ALL')
  const [selectedAccount, setSelectedAccount] = useState<string>('ALL')
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')

  const { data: movementsData, isLoading } = useQuery({
    queryKey: ['movements', selectedType, selectedAccount, selectedCategory],
    queryFn: () =>
      listMovements({
        type: selectedType === 'ALL' ? undefined : (selectedType as MovementType),
        accountId: selectedAccount === 'ALL' ? undefined : selectedAccount,
        categoryId: selectedCategory === 'ALL' ? undefined : selectedCategory,
        size: 50,
      }),
  })

  const { data: stats } = useQuery({
    queryKey: ['movements', 'stats'],
    queryFn: () => getMovementStats(),
  })

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => listAccounts(false),
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => listCategories(),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteMovement,
    onSuccess: () => {
      toast({ title: t('common.delete') })
      void queryClient.invalidateQueries({ queryKey: ['movements'] })
      void queryClient.invalidateQueries({ queryKey: ['accounts'] })
    },
    onError: () => {
      toast({ title: t('errors.generic'), variant: 'destructive' })
    },
  })

  function handleDelete(id: string) {
    if (window.confirm(t('movements.deleteConfirm'))) {
      deleteMutation.mutate(id)
    }
  }

  async function handleExport() {
    setIsExporting(true)
    try {
      const blob = await exportMovementsCsv({
        type: selectedType === 'ALL' ? undefined : (selectedType as MovementType),
        accountId: selectedAccount === 'ALL' ? undefined : selectedAccount,
        categoryId: selectedCategory === 'ALL' ? undefined : selectedCategory,
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'movements.csv'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast({ title: t('movements.exportSuccess') })
    } catch {
      toast({ title: t('movements.exportError'), variant: 'destructive' })
    } finally {
      setIsExporting(false)
    }
  }

  const movements = movementsData?.content ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t('movements.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('movements.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleExport} disabled={isExporting}>
            <Download className="mr-2 h-4 w-4" />
            {isExporting ? t('movements.exporting') : t('movements.exportCsv')}
          </Button>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t('movements.newMovement')}
          </Button>
        </div>
      </div>

      {/* Cashflow Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t('movements.totalIncome')}</CardTitle>
            <ArrowDownRight className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            {stats && Object.keys(stats.totalIncomeByCurrency).length > 0 ? (
              Object.entries(stats.totalIncomeByCurrency).map(([curr, amt]) => (
                <p key={curr} className="text-2xl font-bold text-emerald-600">
                  + <CurrencyAmount amount={amt} currency={curr} />
                </p>
              ))
            ) : (
              <p className="text-2xl font-bold text-emerald-600">
                <CurrencyAmount amount={0} currency="ARS" />
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t('movements.totalExpense')}</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            {stats && Object.keys(stats.totalExpenseByCurrency).length > 0 ? (
              Object.entries(stats.totalExpenseByCurrency).map(([curr, amt]) => (
                <p key={curr} className="text-2xl font-bold text-rose-600">
                  - <CurrencyAmount amount={amt} currency={curr} />
                </p>
              ))
            ) : (
              <p className="text-2xl font-bold text-rose-600">
                <CurrencyAmount amount={0} currency="ARS" />
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t('movements.netCashflow')}</CardTitle>
            <ArrowLeftRight className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            {stats && Object.keys(stats.netCashFlowByCurrency).length > 0 ? (
              Object.entries(stats.netCashFlowByCurrency).map(([curr, amt]) => (
                <p
                  key={curr}
                  className={`text-2xl font-bold ${
                    amt >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  <CurrencyAmount amount={amt} currency={curr} />
                </p>
              ))
            ) : (
              <p className="text-2xl font-bold">
                <CurrencyAmount amount={0} currency="ARS" />
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-4 flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="h-4 w-4" />
            <span>{t('common.filter')}:</span>
          </div>

          <Select value={selectedType} onValueChange={setSelectedType}>
            <SelectTrigger className="w-[140px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t('movements.allTypes')}</SelectItem>
              <SelectItem value="EXPENSE">{t('movements.expense')}</SelectItem>
              <SelectItem value="INCOME">{t('movements.income')}</SelectItem>
              <SelectItem value="TRANSFER">{t('movements.transfer')}</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedAccount} onValueChange={setSelectedAccount}>
            <SelectTrigger className="w-[160px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t('movements.allAccounts')}</SelectItem>
              {accounts.map((acc) => (
                <SelectItem key={acc.id} value={acc.id}>
                  {acc.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-[160px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t('movements.allCategories')}</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Movements Table / List */}
      <Card>
        <CardContent className="p-0">
          {movements.length === 0 && !isLoading ? (
            <div className="text-center py-12 px-4 space-y-3">
              <p className="text-base font-semibold">{t('movements.empty')}</p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">{t('movements.emptySubtitle')}</p>
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                {t('movements.newMovement')}
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {movements.map((m) => {
                const isExpense = m.type === 'EXPENSE'
                const isIncome = m.type === 'INCOME'
                const isTransfer = m.type === 'TRANSFER'

                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`p-2.5 rounded-full shrink-0 ${
                          isExpense
                            ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                            : isIncome
                              ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : 'bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                        }`}
                      >
                        {isExpense ? (
                          <ArrowUpRight className="h-4 w-4" />
                        ) : isIncome ? (
                          <ArrowDownRight className="h-4 w-4" />
                        ) : (
                          <ArrowLeftRight className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold truncate">{m.description}</p>
                          {m.categoryName && (
                            <Badge
                              variant="secondary"
                              className="text-xs px-2 py-0"
                              style={{
                                backgroundColor: m.categoryColor ? `${m.categoryColor}20` : undefined,
                                color: m.categoryColor || undefined,
                              }}
                            >
                              {m.categoryName}
                            </Badge>
                          )}
                          {m.cardName && (
                            <Badge variant="outline" className="text-xs px-2 py-0">
                              💳 {m.cardName}
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{format(parseLocalDate(m.date), 'dd/MM/yyyy')}</span>
                          <span>•</span>
                          <span>
                            {isTransfer
                              ? `${m.accountName ?? ''} ➔ ${m.destinationAccountName ?? ''}`
                              : (m.accountName ?? t('movements.noAccount'))}
                          </span>
                          {m.notes && (
                            <>
                              <span>•</span>
                              <span className="italic truncate">{m.notes}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 ml-4">
                      <div className="text-right">
                        <p
                          className={`text-base font-bold ${
                            isExpense
                              ? 'text-rose-600 dark:text-rose-400'
                              : isIncome
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {isExpense ? '-' : isIncome ? '+' : ''}
                          <CurrencyAmount amount={m.amount} currency={m.currency} />
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDelete(m.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <CreateMovementDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  )
}
