import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { deleteAccount, listAccounts, reconcileAccount, updateAccount } from '@/api/accounts'
import { getSummary } from '@/api/finance'
import { getPortfolioSummary } from '@/api/investments'
import type { AccountDto } from '@/types/api'
import { AmountField } from '@/components/finance/Fields'
import { Line, Loading } from '@/components/finance/Lines'
import { Sheet } from '@/components/finance/Sheet'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/useToast'
import { useSave } from '@/hooks/useSave'
import { useEntry } from '@/store/entryStore'
import { amountText, mainCurrency, money, parseAmount } from '@/lib/format'
import { ACCOUNT_TYPES, CreateAccountDialog } from './CreateAccountDialog'

export default function AccountsPage() {
  const openEntry = useEntry((s) => s.open)
  const { data: accounts, isError, refetch } = useQuery({ queryKey: ['accounts', 'archived'], queryFn: () => listAccounts(true) })
  const { data: summary } = useQuery({ queryKey: ['planning', 'summary'], queryFn: getSummary })
  const { data: portfolio } = useQuery({ queryKey: ['portfolio-summary'], queryFn: getPortfolioSummary })
  const [selected, setSelected] = useState<AccountDto | null>(null)
  const [editing, setEditing] = useState<AccountDto | null>(null)
  const [creating, setCreating] = useState(false)

  if (!accounts) return <Loading failed={isError} retry={() => void refetch()} />
  const active = accounts.filter((a) => !a.archived)
  const archived = accounts.filter((a) => a.archived)

  const worth: Record<string, number> = {}
  const add = (currency: string, amount: number) => { worth[currency] = Math.round(((worth[currency] ?? 0) + amount) * 100) / 100 }
  active.filter((a) => a.includeInNetWorth).forEach((a) => add(a.currency, a.currentBalance))
  summary?.owedToMe.forEach((d) => add(d.currency, d.pending))
  summary?.iOwe.forEach((d) => add(d.currency, -d.pending))
  if (portfolio?.totalValueUsd) add('USD', portfolio.totalValueUsd)

  const list = (title: string, items: AccountDto[]) => items.length > 0 && (
    <>
      <h2>{title}</h2>
      <ul>
        {items.map((a) => (
          <Line key={a.id} name={a.name} detail={ACCOUNT_TYPES[a.type]} amount={money(a.currentBalance, a.currency)} tone={a.currentBalance < 0 ? 'bad' : undefined} onClick={() => setSelected(a)} />
        ))}
      </ul>
    </>
  )

  return (
    <div className="page">
      <header>
        <h1>Cuentas</h1>
        <div className="flex flex-wrap gap-2">
          {active.length > 1 && <Button variant="outline" className="h-11 text-base" onClick={() => openEntry({ kind: 'transfer' })}>Pasar entre cuentas</Button>}
          <Button className="h-11 text-base font-bold" onClick={() => setCreating(true)}>Agregar cuenta</Button>
        </div>
      </header>
      {active.length === 0 && <p>Agregá las cuentas que usás con el saldo que tienen hoy. Desde ahí Saldo lleva la cuenta.</p>}
      {list('Para todos los días', active.filter((a) => !a.savings))}
      {list('Para ahorrar', active.filter((a) => a.savings))}
      {Object.keys(worth).length > 0 && (
        <>
          <h2>Patrimonio</h2>
          <ul>{Object.entries(worth).map(([currency, amount]) => <Line key={currency} name={`En ${currency}`} amount={money(amount, currency)} tone={amount < 0 ? 'bad' : undefined} />)}</ul>
          <p className="soft mt-2">Suma tus cuentas, tus inversiones y lo que te deben, menos lo que debés. Cada moneda va por separado.</p>
        </>
      )}
      {list('Archivadas', archived)}

      {selected && <BalanceSheet account={selected} onClose={() => setSelected(null)} onEdit={() => { setEditing(selected); setSelected(null) }} />}
      <CreateAccountDialog open={creating || editing !== null} accountToEdit={editing} onOpenChange={() => { setCreating(false); setEditing(null) }} />
    </div>
  )
}

/** Brings the account to what the bank shows, without inventing a movement. */
function BalanceSheet({ account, onClose, onEdit }: { account: AccountDto; onClose: () => void; onEdit: () => void }) {
  const [negative, setNegative] = useState(account.currentBalance < 0)
  const [balance, setBalance] = useState(amountText(Math.abs(account.currentBalance)))
  const [sure, setSure] = useState(false)
  const wanted = parseAmount(balance) * (negative ? -1 : 1)
  const difference = Math.round((wanted - account.currentBalance) * 100) / 100
  const save = useSave(() => updateAccount(account.id, { initialBalance: Math.round((account.initialBalance + difference) * 100) / 100 }), 'Saldo corregido', { onDone: onClose })
  const archive = useSave(() => updateAccount(account.id, { archived: !account.archived }), account.archived ? 'Cuenta activada' : 'Cuenta archivada', { onDone: onClose })
  const remove = useSave(() => deleteAccount(account.id), 'Cuenta borrada', { onDone: onClose })
  const check = useSave(async () => {
    const result = await reconcileAccount(account.id, true)
    toast({ title: result.inSync ? 'El saldo coincide con los movimientos' : `Se corrigió una diferencia de ${money(result.difference, account.currency)}` })
  }, 'Revisado')
  return (
    <Sheet
      title={account.name}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit="Corregir saldo"
      busy={save.isPending || archive.isPending || remove.isPending}
      disabled={difference === 0 || balance.trim() === ''}
      error={save.error ?? archive.error ?? remove.error ?? check.error}
      effect={<p>{difference === 0 ? 'Si tu banco muestra otra cosa, escribí el saldo real.' : `El saldo ${difference > 0 ? 'sube' : 'baja'} ${money(Math.abs(difference), account.currency)}. ${mainCurrency() === account.currency && !account.savings ? 'Tu libre cambia lo mismo y no' : 'No'} se anota como gasto ni ingreso.`}</p>}
    >
      <div className="sentence">
        <label>
          <span className="sr-only">Signo</span>
          <select value={negative ? 'yes' : 'no'} onChange={(e) => setNegative(e.target.value === 'yes')}>
            <option value="no">Tengo</option>
            <option value="yes">Está en rojo por</option>
          </select>
        </label>
        <AmountField label="" currency={account.currency} value={balance} onChange={setBalance} />
      </div>
      <div className="flex flex-wrap gap-x-6">
        <button type="button" className="link" onClick={onEdit}>Cambiar nombre o tipo</button>
        <button type="button" className="link" onClick={() => check.mutate(undefined)}>Revisar contra los movimientos</button>
        <button type="button" className="link" onClick={() => archive.mutate(undefined)}>{account.archived ? 'Volver a usarla' : 'Archivar'}</button>
        <button type="button" className="link bad" onClick={() => (sure ? remove.mutate(undefined) : setSure(true))}>{sure ? 'Sí, borrar la cuenta' : 'Borrar'}</button>
      </div>
    </Sheet>
  )
}
