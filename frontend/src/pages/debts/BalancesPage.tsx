import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getSummary, undoRepayment, type BalanceDto } from '@/api/finance'
import { createDebt } from '@/api/debts'
import { listPayments, recordPayment } from '@/api/payments'
import { AccountField, AmountField, DateField, PersonField, useAccounts } from '@/components/finance/Fields'
import { Group, Loading } from '@/components/finance/Lines'
import { Sheet } from '@/components/finance/Sheet'
import { Button } from '@/components/ui/button'
import { useSave } from '@/hooks/useSave'
import { useAuthStore } from '@/store/authStore'
import { useEntry } from '@/store/entryStore'
import { amountText, dayName, mainCurrency, money, parseAmount, today, whenName } from '@/lib/format'
import { CompensateDebtsDialog } from './CompensateDebtsDialog'
import { CreateDebtDialog } from './CreateDebtDialog'

type Side = 'owedToMe' | 'iOwe'

/** Everything pending with other people, grouped by person. */
export default function BalancesPage() {
  const { data: s, isError, refetch } = useQuery({ queryKey: ['planning', 'summary'], queryFn: getSummary })
  const [repaying, setRepaying] = useState<{ balance: BalanceDto; side: Side } | null>(null)
  const [creating, setCreating] = useState(false)
  const [advanced, setAdvanced] = useState(false)
  const [compensating, setCompensating] = useState(false)
  if (!s) return <Loading failed={isError} retry={() => void refetch()} />

  const list = (side: Side) => {
    const people = new Map<string, BalanceDto[]>()
    for (const b of s[side]) people.set(`${b.name}|${b.currency}`, [...(people.get(`${b.name}|${b.currency}`) ?? []), b])
    return [...people.values()].map((items) => (
      <Group key={items[0].name + items[0].currency} title={items[0].name} open={people.size === 1} amount={money(Math.round(items.reduce((sum, b) => sum + b.pending, 0) * 100) / 100, items[0].currency)}>
        {items.map((b) => <Item key={b.debtId} balance={b} side={side} onRepay={() => setRepaying({ balance: b, side })} />)}
      </Group>
    ))
  }

  return (
    <div className="page">
      <header>
        <h1>Deudas</h1>
        <div className="flex flex-wrap gap-2">
          {s.owedToMe.length > 0 && s.iOwe.length > 0 && <Button variant="outline" className="h-11 text-base" onClick={() => setCompensating(true)}>Compensar</Button>}
          <Button className="h-11 text-base font-bold" onClick={() => setCreating(true)}>Anotar préstamo</Button>
        </div>
      </header>
      <h2 className="with-action">Te deben <b>{money(s.owedToMeTotal)}</b></h2>
      {list('owedToMe')}
      <p className="soft py-2">{s.owedToMe.length ? 'Se suma a tu libre recién cuando registrás que te lo devolvieron.' : 'Nadie te debe nada. Cuando compartas un gasto, aparece acá.'}</p>
      <h2 className="with-action">Debés <b>{money(s.iOweTotal)}</b></h2>
      {list('iOwe')}
      <p className="soft py-2">{s.iOwe.length ? 'Lo que no tiene fecha ya está restado de tu libre.' : 'No le debés a nadie.'}</p>
      <Link className="link mt-4" to="/app/debts/all">Ver todas, también las saldadas</Link>

      {repaying && <RepaySheet {...repaying} onClose={() => setRepaying(null)} />}
      {creating && <LoanSheet onClose={() => setCreating(false)} onAdvanced={() => { setCreating(false); setAdvanced(true) }} />}
      <CreateDebtDialog open={advanced} onOpenChange={setAdvanced} />
      <CompensateDebtsDialog open={compensating} onOpenChange={setCompensating} />
    </div>
  )
}

function Item({ balance: b, side, onRepay }: { balance: BalanceDto; side: Side; onRepay: () => void }) {
  const openEntry = useEntry((s) => s.open)
  const done = b.original - b.pending
  const { data: payments } = useQuery({ queryKey: ['payments', b.debtId], queryFn: () => listPayments(b.debtId, { size: 50 }), enabled: done > 0 })
  const undo = useSave((id: string) => undoRepayment(id), 'Devolución deshecha', { toastError: true })
  const m = (n: number) => money(n, b.currency)
  return (
    <li className="border-b border-border py-2 last:border-0">
      <div className="line border-0 py-0">
        <span>
          {b.description || 'Sin descripción'}
          <small>{[b.dueDate && `Vence el ${dayName(b.dueDate)}`, done > 0 && `${side === 'owedToMe' ? 'Te devolvió' : 'Devolviste'} ${m(done)} de ${m(b.original)}`].filter(Boolean).join('. ')}</small>
        </span>
        <b>{m(b.pending)}</b>
      </div>
      {done > 0 && <div className="bar mb-1"><i style={{ width: `${(done / b.original) * 100}%` }} /></div>}
      {payments?.content.map((p) => (
        <p key={p.id} className="soft flex flex-wrap items-center gap-x-4">
          {whenName(p.paidAt)}, {money(p.amount, p.currency)}
          <button type="button" className="link" disabled={undo.isPending} onClick={() => undo.mutate(p.id)}>Deshacer</button>
        </p>
      ))}
      <div className="flex flex-wrap items-center gap-x-6">
        <button type="button" className="link font-bold" onClick={onRepay}>{side === 'owedToMe' ? 'Me devolvió' : 'Le devolví'}</button>
        {b.expenseId && <button type="button" className="link" onClick={() => openEntry({ kind: 'expense', expenseId: b.expenseId! })}>Ver el gasto</button>}
        <Link className="link" to={`/app/debts/${b.debtId}`}>Detalle</Link>
      </div>
    </li>
  )
}

function RepaySheet({ balance: b, side, onClose }: { balance: BalanceDto; side: Side; onClose: () => void }) {
  const [amount, setAmount] = useState(amountText(b.pending))
  const [accountId, setAccountId] = useState('')
  const [date, setDate] = useState(today())
  const total = parseAmount(amount)
  const mine = side === 'owedToMe'
  const left = Math.round((b.pending - total) * 100) / 100
  const save = useSave(() => recordPayment(b.debtId, { amount: total, currency: b.currency, paidAt: date, description: null, exchangeRate: null, accountId }),
    'Devolución guardada', { onDone: onClose })
  const missing = !total ? 'cuánto fue' : !accountId ? 'qué cuenta' : !date ? 'qué día fue' : null
  return (
    <Sheet
      title={b.description || 'Devolución'}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit={left < 0 ? `Es más de lo pendiente, ${money(b.pending, b.currency)}` : missing ? `Falta ${missing}` : 'Guardar devolución'}
      busy={save.isPending}
      disabled={missing !== null || left < 0}
      error={save.error}
      effect={total > 0 && left >= 0 ? <p>{left === 0 ? 'Con esto queda saldado.' : mine ? `${b.name} te sigue debiendo ${money(left, b.currency)}.` : `Le seguís debiendo ${money(left, b.currency)}.`} {mine ? 'Se suma a tu libre y no cuenta como ingreso.' : 'No cuenta como un gasto nuevo.'}</p> : undefined}
    >
      <div className="sentence">
        <AmountField label={mine ? `${b.name} me devolvió` : `Le devolví a ${b.name}`} currency={b.currency} value={amount} onChange={setAmount} autoFocus />
        <AccountField label={mine ? 'a' : 'desde'} value={accountId} onChange={setAccountId} only={(a) => a.currency === b.currency} />
        <DateField value={date} onChange={setDate} />
      </div>
    </Sheet>
  )
}

function LoanSheet({ onClose, onAdvanced }: { onClose: () => void; onAdvanced: () => void }) {
  const me = useAuthStore((s) => s.user!.id)
  const accounts = useAccounts()
  const [lent, setLent] = useState(true)
  const [person, setPerson] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [accountId, setAccountId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const total = parseAmount(amount)
  const currency = accounts.find((a) => a.id === accountId)?.currency ?? mainCurrency()
  const missing = !person ? 'la persona' : !total ? 'cuánto fue' : null
  const save = useSave(() => createDebt({
    description: description.trim() || 'Préstamo', originalAmount: total, originalCurrency: currency, settlementCurrency: null,
    dueDate: dueDate || null, estimatedExchangeRate: null, manualExchangeRate: null,
    creditorUserId: lent ? me : null, creditorContactId: lent ? null : person,
    debtorUserId: lent ? null : me, debtorContactId: lent ? person : null,
    interestConfig: null, recurringConfig: null, installmentConfig: null, accountId: accountId || null,
  }), 'Préstamo guardado', { onDone: onClose })
  return (
    <Sheet
      title="Anotar préstamo"
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit={missing ? `Falta ${missing}` : 'Guardar préstamo'}
      busy={save.isPending}
      disabled={missing !== null}
      error={save.error}
      effect={total > 0 ? (
        <p>
          {lent ? 'No es un gasto: te lo tienen que devolver.' : 'No es un ingreso: lo tenés que devolver.'}{' '}
          {accountId ? `${lent ? 'Salen' : 'Entran'} ${money(total, currency)} ${lent ? 'de' : 'a'} tu cuenta.` : 'El saldo de tus cuentas no cambia.'}
        </p>
      ) : undefined}
    >
      <div className="sentence">
        <label>
          <span className="sr-only">Quién prestó</span>
          <select value={lent ? 'yes' : 'no'} onChange={(e) => setLent(e.target.value === 'yes')}>
            <option value="yes">Le presté</option>
            <option value="no">Me prestó</option>
          </select>
        </label>
        <PersonField label={lent ? 'a' : ''} value={person} onChange={setPerson} />
        <AmountField label="" currency={currency} value={amount} onChange={setAmount} />
        <label>por <input type="text" autoComplete="off" maxLength={255} placeholder="opcional" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label>
          {lent ? 'desde' : 'a'}{' '}
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">ninguna cuenta, fue antes</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <DateField label="y vence el (opcional)" value={dueDate} onChange={setDueDate} />
      </div>
      <div><button type="button" className="link" onClick={onAdvanced}>Tiene intereses o se devuelve en cuotas</button></div>
    </Sheet>
  )
}
