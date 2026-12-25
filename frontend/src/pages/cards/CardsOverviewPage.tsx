import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  deleteRecurring, listInstallmentPurchases, listRecurring, listStatements, payRecurring, payStatement, saveRecurring, skipRecurring,
  type RecurringExpenseDto, type StatementDto,
} from '@/api/finance'
import { AccountField, AmountField, CategoryField, DateField, MethodField, methodOf, readMethod, useCards } from '@/components/finance/Fields'
import { Group, Line, Loading } from '@/components/finance/Lines'
import { Sheet } from '@/components/finance/Sheet'
import { Button } from '@/components/ui/button'
import { useSave } from '@/hooks/useSave'
import { useEntry } from '@/store/entryStore'
import { amountText, dayName, isoDate, monthName, money, parseAmount, today } from '@/lib/format'
import { parseLocalDate } from '@/lib/utils'

/** What is already committed: statements, installments and fixed expenses. */
export default function CardsOverviewPage() {
  const openEntry = useEntry((s) => s.open)
  const cards = useCards()
  const statements = useQuery({ queryKey: ['statements'], queryFn: listStatements })
  const { data: purchases = [] } = useQuery({ queryKey: ['installments'], queryFn: listInstallmentPurchases })
  const { data: recurring = [] } = useQuery({ queryKey: ['recurring'], queryFn: listRecurring })
  const [paying, setPaying] = useState<StatementDto | null>(null)
  const [fixed, setFixed] = useState<RecurringExpenseDto | 'new' | null>(null)
  const [settling, setSettling] = useState<RecurringExpenseDto | null>(null)
  if (!statements.data) return <Loading failed={statements.isError} retry={() => void statements.refetch()} />
  // Later ones only hold installments, which are listed month by month below.
  const soon = new Date()
  soon.setDate(soon.getDate() + 62)
  const upcoming = statements.data.filter((s) => s.dueDate <= isoDate(soon))
  const unfinished = purchases.filter((p) => p.paidInstallments < p.installmentCount)
  const finished = purchases.filter((p) => p.paidInstallments === p.installmentCount)

  // What each coming month already carries in installments.
  const months = new Map<string, number>()
  for (const p of unfinished) for (const i of p.installments) if (!i.paid) {
    const key = `${i.dueDate.slice(0, 7)}|${p.currency}`
    months.set(key, (months.get(key) ?? 0) + i.amount)
  }

  return (
    <div className="page">
      <header>
        <h1>Tarjetas y gastos fijos</h1>
        <Link className="link" to="/app/settings/cards">{cards.length ? 'Mis tarjetas' : 'Agregar una tarjeta'}</Link>
      </header>

      <h2>Resúmenes por pagar</h2>
      {upcoming.map((s, index) => (
        <Group key={`${s.cardId}${s.dueDate}${s.currency}`} open={index === 0} title={<span>{s.cardName}<small className="soft block">Vence el {dayName(s.dueDate)}</small></span>} amount={money(s.total, s.currency)}>
          {s.items.map((i) => (
            <Line key={i.expenseId + i.number} name={i.description} detail={i.count > 1 ? `Cuota ${i.number} de ${i.count}` : undefined} amount={money(i.amount, s.currency)} onClick={() => openEntry({ kind: 'expense', expenseId: i.expenseId })} />
          ))}
          <li className="py-2"><Button className="h-11 text-base font-bold" onClick={() => setPaying(s)}>Ya lo pagué</Button></li>
        </Group>
      ))}
      {upcoming.length === 0 && <p className="soft py-3">No hay resúmenes que venzan en los próximos dos meses.</p>}

      <h2>Cuotas</h2>
      <ul>
        {unfinished.map((p) => (
          <li key={p.id}>
            <button type="button" className="line" onClick={() => openEntry({ kind: 'expense', expenseId: p.id })}>
              <span>
                {p.description}
                <small>Compra de {money(p.totalAmount, p.currency)}. Pagaste {p.paidInstallments} de {p.installmentCount}, faltan {money(p.remainingAmount, p.currency)}</small>
                <span className="bar mt-1.5 block"><i style={{ width: `${(p.paidInstallments / p.installmentCount) * 100}%` }} /></span>
              </span>
              <b>{money(p.installments.find((i) => !i.paid)?.amount ?? 0, p.currency)}</b>
            </button>
          </li>
        ))}
      </ul>
      {unfinished.length === 0 && <p className="soft py-3">No estás pagando nada en cuotas.</p>}
      {months.size > 0 && (
        <Group title="Cuánto pesan mes a mes" amount="">
          {[...months].sort().map(([key, total]) => {
            const [month, currency] = key.split('|')
            return <Line key={key} name={monthName(parseLocalDate(`${month}-01`))} amount={money(Math.round(total * 100) / 100, currency)} />
          })}
        </Group>
      )}
      {finished.length > 0 && (
        <Group title="Terminadas" amount={finished.length}>
          {finished.map((p) => <Line key={p.id} name={p.description} detail={`${p.installmentCount} cuotas`} amount={money(p.totalAmount, p.currency)} onClick={() => openEntry({ kind: 'expense', expenseId: p.id })} />)}
        </Group>
      )}

      <h2 className="with-action">Gastos fijos <button type="button" className="link" onClick={() => setFixed('new')}>Agregar</button></h2>
      <ul>
        {recurring.map((r) => (
          <li key={r.id} className="border-b border-border py-2">
            <div className="line border-0 py-0">
              <span>{r.description}<small>Vence el {dayName(r.nextDue)}, con {r.methodName}</small></span>
              <b>{money(r.amount, r.currency)}</b>
            </div>
            <div className="flex flex-wrap gap-x-6">
              <button type="button" className="link font-bold" onClick={() => setSettling(r)}>Ya lo pagué</button>
              <SkipButton id={r.id} />
              <button type="button" className="link" onClick={() => setFixed(r)}>Cambiar</button>
            </div>
          </li>
        ))}
      </ul>
      {recurring.length === 0 && <p className="soft py-3">Alquiler, internet, gimnasio: lo que pagás todos los meses se resta solo antes de que venza.</p>}

      {paying && <StatementSheet statement={paying} onClose={() => setPaying(null)} />}
      {settling && <SettleSheet item={settling} onClose={() => setSettling(null)} />}
      {fixed && <RecurringSheet item={fixed === 'new' ? undefined : fixed} onClose={() => setFixed(null)} />}
    </div>
  )
}

function SkipButton({ id }: { id: string }) {
  const skip = useSave(() => skipRecurring(id), 'Pasó al mes que viene', { toastError: true })
  return <button type="button" className="link" disabled={skip.isPending} onClick={() => skip.mutate(undefined)}>Este mes no</button>
}

function StatementSheet({ statement: s, onClose }: { statement: StatementDto; onClose: () => void }) {
  const [accountId, setAccountId] = useState('')
  const [date, setDate] = useState(today())
  const save = useSave(() => payStatement(s.cardId, { accountId, dueDate: s.dueDate, date }), 'Resumen pagado', { onDone: onClose })
  return (
    <Sheet
      title={`Resumen de ${s.cardName}`}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit={!accountId ? 'Falta la cuenta' : !date ? 'Falta el día' : 'Guardar pago'}
      busy={save.isPending}
      disabled={!accountId || !date}
      error={save.error}
      effect={<p>Salen {money(s.total, s.currency)} de tu cuenta. No es un gasto nuevo: ya contaste cada compra.</p>}
    >
      <div className="sentence">
        <span>Pagué {money(s.total, s.currency)}</span>
        <AccountField label="desde" value={accountId} onChange={setAccountId} only={(a) => a.currency === s.currency} />
        <DateField value={date} onChange={setDate} />
      </div>
    </Sheet>
  )
}

function SettleSheet({ item, onClose }: { item: RecurringExpenseDto; onClose: () => void }) {
  const [amount, setAmount] = useState(amountText(item.amount))
  const [date, setDate] = useState(today())
  const total = parseAmount(amount)
  const save = useSave(() => payRecurring(item.id, { amount: total, date }), 'Gasto guardado', { onDone: onClose })
  return (
    <Sheet title={item.description} onClose={onClose} onSubmit={() => save.mutate(undefined)} submit="Guardar gasto" busy={save.isPending} disabled={!total || !date} error={save.error}
      effect={<p>Queda como gasto con {item.methodName} y el próximo vence un mes después.</p>}>
      <div className="sentence">
        <AmountField label="Este mes fueron" currency={item.currency} value={amount} onChange={setAmount} autoFocus />
        <DateField value={date} onChange={setDate} />
      </div>
    </Sheet>
  )
}

function RecurringSheet({ item, onClose }: { item?: RecurringExpenseDto; onClose: () => void }) {
  const [amount, setAmount] = useState(item ? amountText(item.amount) : '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? '')
  const [method, setMethod] = useState(item ? methodOf(item) : '')
  const [nextDue, setNextDue] = useState(item?.nextDue ?? today())
  const [sure, setSure] = useState(false)
  const total = parseAmount(amount)
  const missing = !total ? 'cuánto es' : !description.trim() ? 'en qué es' : !method ? 'con qué lo pagás' : !nextDue ? 'cuándo vence' : null
  const save = useSave(() => saveRecurring({ description: description.trim(), amount: total, nextDue, categoryId: categoryId || null, ...readMethod(method) }, item?.id),
    'Gasto fijo guardado', { onDone: onClose })
  const remove = useSave(() => deleteRecurring(item!.id), 'Gasto fijo borrado', { onDone: onClose })
  return (
    <Sheet
      title={item ? 'Cambiar gasto fijo' : 'Agregar gasto fijo'}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit={missing ? `Falta ${missing}` : 'Guardar gasto fijo'}
      busy={save.isPending || remove.isPending}
      disabled={missing !== null}
      error={save.error ?? remove.error}
      onDelete={item ? () => (sure ? remove.mutate(undefined) : setSure(true)) : undefined}
      deleteLabel={sure ? 'Sí, no lo pago más' : 'No lo pago más'}
      effect={<p className="soft">Saldo te lo resta antes de que venza. No lo paga por vos.</p>}
    >
      <div className="sentence">
        <AmountField label="Todos los meses pago" value={amount} onChange={setAmount} autoFocus={!item} />
        <label>de <input type="text" autoComplete="off" maxLength={255} placeholder="internet, alquiler…" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <CategoryField type="EXPENSE" label="y va en" value={categoryId} onChange={setCategoryId} />
        <MethodField label="con" value={method} onChange={setMethod} />
        <DateField label="y el próximo vence el" value={nextDue} onChange={setNextDue} />
      </div>
    </Sheet>
  )
}
