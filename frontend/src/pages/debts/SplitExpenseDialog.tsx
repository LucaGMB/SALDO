import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from '@/hooks/useToast'
import { listContacts } from '@/api/contacts'
import { listAccounts } from '@/api/accounts'
import { listCards } from '@/api/cards'
import { listCategories } from '@/api/categories'
import { splitExpense } from '@/api/debts'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Trash2, Users, CreditCard, Wallet, Split } from 'lucide-react'

interface SplitExpenseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface ParticipantRow {
  contactId: string | null
  name: string
  isCurrentUser: boolean
  amount: number
  owesCurrentUser: boolean
}

const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT'] as const

export function SplitExpenseDialog({ open, onOpenChange }: SplitExpenseDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  // Form states
  const [title, setTitle] = useState('')
  const [totalAmount, setTotalAmount] = useState<number>(0)
  const [currency, setCurrency] = useState('ARS')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [payerType, setPayerType] = useState<'ME' | 'CONTACT'>('ME')
  const [paidByContactId, setPaidByContactId] = useState<string>('')
  const [paymentMethodType, setPaymentMethodType] = useState<'NONE' | 'ACCOUNT' | 'CARD'>('NONE')
  const [accountId, setAccountId] = useState<string>('')
  const [cardId, setCardId] = useState<string>('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [installments, setInstallments] = useState<number>(1)
  const [firstDueDate, setFirstDueDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  )

  // Participants
  const [participants, setParticipants] = useState<ParticipantRow[]>([
    { contactId: null, name: t('debts.split.me'), isCurrentUser: true, amount: 0, owesCurrentUser: false }
  ])

  // Queries
  const { data: contactsData } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => listContacts({ size: 100 }),
    enabled: open,
  })
  const contacts = contactsData?.content ?? []

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => listAccounts(),
    enabled: open,
  })

  const { data: cards = [] } = useQuery({
    queryKey: ['cards'],
    queryFn: () => listCards(),
    enabled: open,
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => listCategories(),
    enabled: open,
  })

  // Calculations
  const sumParticipants = useMemo(() => {
    return participants.reduce((acc, p) => acc + (Number(p.amount) || 0), 0)
  }, [participants])

  const diff = useMemo(() => {
    return Math.round((totalAmount - sumParticipants) * 100) / 100
  }, [totalAmount, sumParticipants])

  // Split equally helper
  const handleSplitEqually = () => {
    if (totalAmount <= 0 || participants.length === 0) return
    const count = participants.length
    const rawPerPerson = totalAmount / count
    const roundedPerPerson = Math.round(rawPerPerson * 100) / 100
    const remainder = Math.round((totalAmount - roundedPerPerson * count) * 100) / 100

    setParticipants(prev =>
      prev.map((p, idx) => ({
        ...p,
        amount: idx === 0 ? roundedPerPerson + remainder : roundedPerPerson,
      }))
    )
  }

  // Add contact to participants
  const handleAddContact = (contactId: string) => {
    if (!contactId || participants.some(p => p.contactId === contactId)) return
    const contact = contacts.find(c => c.id === contactId)
    if (!contact) return

    setParticipants(prev => [
      ...prev,
      {
        contactId: contact.id,
        name: `${contact.firstName} ${contact.lastName || ''}`.trim(),
        isCurrentUser: false,
        amount: 0,
        owesCurrentUser: false,
      },
    ])
  }

  // Remove participant
  const handleRemoveParticipant = (index: number) => {
    if (participants[index].isCurrentUser) return
    setParticipants(prev => prev.filter((_, idx) => idx !== index))
  }

  // Mutation
  const mutation = useMutation({
    mutationFn: splitExpense,
    onSuccess: (res) => {
      toast({
        title: t('common.success', 'Éxito'),
        description: res.summary,
      })
      queryClient.invalidateQueries({ queryKey: ['debts'] })
      queryClient.invalidateQueries({ queryKey: ['debtStats'] })
      queryClient.invalidateQueries({ queryKey: ['movements'] })
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      onOpenChange(false)
      // reset
      setTitle('')
      setTotalAmount(0)
      setParticipants([{ contactId: null, name: t('debts.split.me'), isCurrentUser: true, amount: 0, owesCurrentUser: false }])
    },
    onError: (err: any) => {
      const msg = err.response?.data?.message || err.message || t('debts.split.genericError')
      toast({
        title: t('common.error', 'Error'),
        description: msg,
        variant: 'destructive',
      })
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast({ title: t('debts.split.errorTitle'), description: t('debts.split.titleRequired'), variant: 'destructive' })
      return
    }
    if (totalAmount <= 0) {
      toast({ title: t('debts.split.errorTitle'), description: t('debts.split.amountRequired'), variant: 'destructive' })
      return
    }
    if (Math.abs(diff) > 0.05) {
      toast({
        title: t('debts.split.splitErrorTitle'),
        description: t('debts.split.splitMismatch', { sum: sumParticipants, total: totalAmount }),
        variant: 'destructive',
      })
      return
    }
    if (payerType === 'CONTACT' && !paidByContactId) {
      toast({ title: t('debts.split.errorTitle'), description: t('debts.split.payerRequired'), variant: 'destructive' })
      return
    }

    mutation.mutate({
      title: title.trim(),
      totalAmount,
      currency,
      date,
      paidByContactId: payerType === 'CONTACT' ? paidByContactId : null,
      accountId: payerType === 'ME' && paymentMethodType === 'ACCOUNT' && accountId ? accountId : null,
      cardId: payerType === 'ME' && paymentMethodType === 'CARD' && cardId ? Number(cardId) : null,
      categoryId: categoryId || null,
      installments: installments > 1 ? installments : 1,
      firstDueDate,
      participants: participants.map(p => ({
        contactId: p.contactId,
        isCurrentUser: p.isCurrentUser,
        amount: Number(p.amount) || 0,
        owesCurrentUser: p.owesCurrentUser,
      })),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Split className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-xl">{t('debts.split.title')}</DialogTitle>
              <p className="text-xs text-muted-foreground">
                {t('debts.split.description')}
              </p>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Title & Amount */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 space-y-1.5">
              <Label htmlFor="split-title">{t('debts.split.concept')}</Label>
              <Input
                id="split-title"
                placeholder={t('debts.split.conceptPlaceholder')}
                value={title}
                onChange={e => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="split-currency">{t('debts.split.currency')}</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger id="split-currency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map(curr => (
                    <SelectItem key={curr} value={curr}>{curr}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="split-total">{t('debts.split.totalAmount')}</Label>
              <Input
                id="split-total"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={totalAmount || ''}
                onChange={e => setTotalAmount(parseFloat(e.target.value) || 0)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="split-date">{t('debts.split.date')}</Label>
              <Input
                id="split-date"
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
              />
            </div>
          </div>

          {/* Payer selection */}
          <div className="p-3.5 rounded-lg border bg-muted/30 space-y-3">
            <Label className="text-sm font-semibold flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-primary" /> {t('debts.split.whoPaid')}
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={payerType === 'ME' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setPayerType('ME')
                  setPaidByContactId('')
                }}
              >
                {t('debts.split.iPaid')}
              </Button>
              <Button
                type="button"
                variant={payerType === 'CONTACT' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setPayerType('CONTACT')}
              >
                {t('debts.split.friendPaid')}
              </Button>
            </div>

            {payerType === 'CONTACT' && (
              <div className="space-y-1.5 pt-1">
                <Label htmlFor="paid-by-contact">{t('debts.split.selectPayer')}</Label>
                <Select value={paidByContactId} onValueChange={setPaidByContactId}>
                  <SelectTrigger id="paid-by-contact">
                    <SelectValue placeholder={t('debts.split.payerPlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {contacts.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.firstName} {c.lastName || ''} {c.nickname ? `(${c.nickname})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {payerType === 'ME' && (
              <div className="space-y-2 pt-1 border-t">
                <Label className="text-xs text-muted-foreground">{t('debts.split.paymentMethod')}</Label>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant={paymentMethodType === 'NONE' ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setPaymentMethodType('NONE')}
                  >
                    {t('debts.split.noMovement')}
                  </Button>
                  <Button
                    type="button"
                    variant={paymentMethodType === 'ACCOUNT' ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setPaymentMethodType('ACCOUNT')}
                  >
                    {t('debts.split.accountWallet')}
                  </Button>
                  <Button
                    type="button"
                    variant={paymentMethodType === 'CARD' ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setPaymentMethodType('CARD')}
                  >
                    {t('debts.split.creditCard')}
                  </Button>
                </div>

                {paymentMethodType === 'ACCOUNT' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Select value={accountId} onValueChange={setAccountId}>
                      <SelectTrigger>
                        <SelectValue placeholder={t('debts.split.chooseAccount')} />
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.map(acc => (
                          <SelectItem key={acc.id} value={acc.id}>
                            {acc.name} ({acc.currency})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select value={categoryId} onValueChange={setCategoryId}>
                      <SelectTrigger>
                        <SelectValue placeholder={t('debts.split.categoryOptional')} />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.filter(cat => cat.type === 'EXPENSE').map(cat => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {paymentMethodType === 'CARD' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Select value={cardId} onValueChange={setCardId}>
                      <SelectTrigger>
                        <SelectValue placeholder={t('debts.split.chooseCard')} />
                      </SelectTrigger>
                      <SelectContent>
                        {cards.map(c => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.name} {c.lastFourDigits ? `(••${c.lastFourDigits})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select value={categoryId} onValueChange={setCategoryId}>
                      <SelectTrigger>
                        <SelectValue placeholder={t('debts.split.categoryOptional')} />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.filter(cat => cat.type === 'EXPENSE').map(cat => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cuotas / Installments */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-lg border bg-muted/20">
            <div className="space-y-1.5">
              <Label htmlFor="split-installments" className="flex items-center gap-1.5 text-xs font-semibold">
                <CreditCard className="h-3.5 w-3.5" /> {t('debts.split.installmentsCount')}
              </Label>
              <Select value={String(installments)} onValueChange={v => setInstallments(parseInt(v))}>
                <SelectTrigger id="split-installments">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">{t('debts.split.onePayment')}</SelectItem>
                  <SelectItem value="2">{t('debts.split.installmentsN', { count: 2 })}</SelectItem>
                  <SelectItem value="3">{t('debts.split.installmentsN', { count: 3 })}</SelectItem>
                  <SelectItem value="6">{t('debts.split.installmentsN', { count: 6 })}</SelectItem>
                  <SelectItem value="12">{t('debts.split.installmentsN', { count: 12 })}</SelectItem>
                  <SelectItem value="18">{t('debts.split.installmentsN', { count: 18 })}</SelectItem>
                  <SelectItem value="24">{t('debts.split.installmentsN', { count: 24 })}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="first-due-date" className="text-xs font-semibold">{t('debts.split.firstDueDate')}</Label>
              <Input
                id="first-due-date"
                type="date"
                value={firstDueDate}
                onChange={e => setFirstDueDate(e.target.value)}
              />
            </div>
          </div>

          {/* Participants list */}
          <div className="space-y-2 border rounded-lg p-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-semibold flex items-center gap-1.5">
                <Users className="h-4 w-4 text-primary" /> {t('debts.split.participants')}
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1"
                onClick={handleSplitEqually}
              >
                <Split className="h-3.5 w-3.5" /> {t('debts.split.splitEqually')}
              </Button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {participants.map((p, idx) => (
                <div key={idx} className="flex items-center gap-2 p-2 rounded-md bg-muted/40 text-sm">
                  <div className="flex-1 font-medium">
                    {p.name}
                    {p.isCurrentUser && <span className="ml-2 text-xs text-muted-foreground font-normal">{t('debts.split.yourShare')}</span>}
                  </div>

                  {payerType === 'CONTACT' && !p.isCurrentUser && p.contactId !== paidByContactId && (
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer mr-2">
                      <input
                        type="checkbox"
                        checked={p.owesCurrentUser}
                        onChange={e => {
                          const checked = e.target.checked
                          setParticipants(prev =>
                            prev.map((item, i) => i === idx ? { ...item, owesCurrentUser: checked } : item)
                          )
                        }}
                        className="rounded"
                      />
                      <span>{t('debts.split.owesMe')}</span>
                    </label>
                  )}

                  <div className="w-32">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      className="h-8 text-right"
                      value={p.amount || ''}
                      onChange={e => {
                        const val = parseFloat(e.target.value) || 0
                        setParticipants(prev =>
                          prev.map((item, i) => i === idx ? { ...item, amount: val } : item)
                        )
                      }}
                    />
                  </div>

                  {!p.isCurrentUser && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => handleRemoveParticipant(idx)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {/* Add more contacts */}
            <div className="pt-2 flex gap-2">
              <Select onValueChange={handleAddContact}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder={t('debts.split.addFriend')} />
                </SelectTrigger>
                <SelectContent>
                  {contacts
                    .filter(c => !participants.some(p => p.contactId === c.id))
                    .map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.firstName} {c.lastName || ''} {c.nickname ? `(${c.nickname})` : ''}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            {/* Difference / Balance check */}
            <div className="pt-2 border-t flex justify-between items-center text-xs font-medium">
              <span>{t('debts.split.sumParts', { sum: sumParticipants.toFixed(2), total: totalAmount.toFixed(2) })}</span>
              <span className={Math.abs(diff) <= 0.05 ? 'text-emerald-600 font-semibold' : 'text-destructive font-semibold'}>
                {Math.abs(diff) <= 0.05 ? t('debts.split.exactSplit') : t('debts.split.difference', { diff: diff.toFixed(2) })}
              </span>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || totalAmount <= 0 || Math.abs(diff) > 0.05}
            >
              {mutation.isPending ? t('common.saving') : t('debts.split.createButton')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
