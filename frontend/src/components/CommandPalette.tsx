import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  CreditCard,
  Landmark,
  Plus,
  Search,
  Settings,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { CreateMovementDialog } from '@/pages/movements/CreateMovementDialog'
import { SplitExpenseDialog } from '@/pages/debts/SplitExpenseDialog'
import { CreateHoldingDialog } from '@/pages/investments/CreateHoldingDialog'
import { CreateAccountDialog } from '@/pages/accounts/CreateAccountDialog'

interface CommandPaletteProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  trigger?: ReactNode
}

type CommandItem = {
  id: string
  title: string
  keywords: string
  icon: typeof Search
  action: () => void
}

export function CommandPalette({ open, defaultOpen = false, onOpenChange, trigger }: CommandPaletteProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const [query, setQuery] = useState('')
  const [movementOpen, setMovementOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false)
  const [investmentOpen, setInvestmentOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const isControlled = open !== undefined
  const isOpen = isControlled ? open : internalOpen

  const setOpen = (nextOpen: boolean) => {
    if (!isControlled) setInternalOpen(nextOpen)
    onOpenChange?.(nextOpen)
    if (!nextOpen) setQuery('')
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        const nextOpen = !isOpen
        if (!isControlled) setInternalOpen(nextOpen)
        onOpenChange?.(nextOpen)
        if (!nextOpen) setQuery('')
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isControlled, isOpen, onOpenChange])

  const items = useMemo<CommandItem[]>(() => [
    { id: 'dashboard', title: t('commandPalette.dashboard'), keywords: 'home panel dashboard', icon: Settings, action: () => navigate('/app/dashboard') },
    { id: 'accounts', title: t('commandPalette.accounts'), keywords: 'accounts wallets cuentas billeteras', icon: Landmark, action: () => navigate('/app/accounts') },
    { id: 'movements', title: t('commandPalette.movements'), keywords: 'movements transactions movimientos', icon: ArrowLeftRight, action: () => navigate('/app/movements') },
    { id: 'investments', title: t('commandPalette.investments'), keywords: 'investments portfolio inversiones', icon: TrendingUp, action: () => navigate('/app/investments') },
    { id: 'debts', title: t('commandPalette.debts'), keywords: 'debts loans deudas', icon: CreditCard, action: () => navigate('/app/debts') },
    { id: 'contacts', title: t('commandPalette.contacts'), keywords: 'contacts people contactos', icon: Users, action: () => navigate('/app/contacts') },
    { id: 'settings', title: t('commandPalette.settings'), keywords: 'settings preferences ajustes', icon: Settings, action: () => navigate('/app/settings') },
    { id: 'new-movement', title: t('commandPalette.newMovement'), keywords: 'new movement transaction nuevo movimiento', icon: Plus, action: () => setMovementOpen(true) },
    { id: 'split-expense', title: t('commandPalette.splitExpense'), keywords: 'split expense debt dividir gasto', icon: Plus, action: () => setSplitOpen(true) },
    { id: 'new-investment', title: t('commandPalette.newInvestment'), keywords: 'new investment holding nueva inversión', icon: Plus, action: () => setInvestmentOpen(true) },
    { id: 'new-account', title: t('commandPalette.newAccount'), keywords: 'new account wallet nueva cuenta', icon: Plus, action: () => setAccountOpen(true) },
  ], [navigate, t])

  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filteredItems = items.filter((item) =>
    `${item.title} ${item.keywords}`.toLocaleLowerCase().includes(normalizedQuery)
  )
  const navigationItems = filteredItems.filter((item) => !item.id.startsWith('new-') && item.id !== 'split-expense')
  const actionItems = filteredItems.filter((item) => item.id.startsWith('new-') || item.id === 'split-expense')

  const runItem = (item: CommandItem) => {
    setOpen(false)
    item.action()
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setOpen}>
        {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogHeader className="sr-only">
            <DialogTitle>{t('commandPalette.title')}</DialogTitle>
          </DialogHeader>
          <div className="flex items-center border-b px-4">
            <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('commandPalette.placeholder')}
              aria-label={t('commandPalette.placeholder')}
              className="border-0 shadow-none focus-visible:ring-0"
            />
          </div>
          <div className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
            {navigationItems.length > 0 && (
              <CommandSection title={t('commandPalette.navigation')} items={navigationItems} onSelect={runItem} />
            )}
            {actionItems.length > 0 && (
              <CommandSection title={t('commandPalette.actions')} items={actionItems} onSelect={runItem} />
            )}
            {filteredItems.length === 0 && (
              <p className="p-4 text-center text-sm text-muted-foreground">{t('commandPalette.noResults')}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <CreateMovementDialog open={movementOpen} onOpenChange={setMovementOpen} />
      <SplitExpenseDialog open={splitOpen} onOpenChange={setSplitOpen} />
      <CreateHoldingDialog open={investmentOpen} onOpenChange={setInvestmentOpen} />
      <CreateAccountDialog open={accountOpen} onOpenChange={setAccountOpen} />
    </>
  )
}

function CommandSection({ title, items, onSelect }: { title: string; items: CommandItem[]; onSelect: (item: CommandItem) => void }) {
  return (
    <section>
      <h2 className="px-2 py-2 text-xs font-semibold text-muted-foreground">{title}</h2>
      {items.map((item) => {
        const Icon = item.icon
        return (
          <button
            key={item.id}
            type="button"
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
            onClick={() => onSelect(item)}
          >
            <Icon className="h-4 w-4 text-muted-foreground" />
            <span>{item.title}</span>
          </button>
        )
      })}
    </section>
  )
}
