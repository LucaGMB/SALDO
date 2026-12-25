import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { addSavingsEntry, deleteGoal, deleteSavingsEntry, getSavings, orderGoals, saveGoal, type SavingsDto } from '@/api/finance'
import { AmountField, DateField } from '@/components/finance/Fields'
import { Line, Loading } from '@/components/finance/Lines'
import { Sheet } from '@/components/finance/Sheet'
import { Button } from '@/components/ui/button'
import { useSave } from '@/hooks/useSave'
import { amountText, money, parseAmount, today, whenName } from '@/lib/format'

type Goal = SavingsDto['goals'][number]

export default function SavingsPage() {
  const { data: s, isError, refetch } = useQuery({ queryKey: ['planning', 'savings'], queryFn: getSavings })
  const [goal, setGoal] = useState<Goal | 'new' | null>(null)
  const [adjusting, setAdjusting] = useState(false)
  const order = useSave((ids: string[]) => orderGoals(ids), 'Orden cambiado', { toastError: true })
  const undo = useSave((id: string) => deleteSavingsEntry(id), 'Borrado', { toastError: true })
  if (!s) return <Loading failed={isError} retry={() => void refetch()} />
  const m = (n: number) => money(n, s.currency)

  function raise(index: number) {
    const ids = s!.goals.map((g) => g.id)
    ids.splice(index - 1, 0, ...ids.splice(index, 1))
    order.mutate(ids)
  }

  return (
    <div className="page">
      <header>
        <h1>Tus ahorros</h1>
        <Button className="h-11 text-base font-bold" onClick={() => setAdjusting(true)}>Apartar o usar</Button>
      </header>
      <ul>
        <Line name="Apartado, todavía en tus cuentas" detail={`El ${s.percent}% de lo que entra`} amount={m(s.setAside)} to="/app/settings/planning" />
        {s.accounts.map((a) => <Line key={a.id} name={a.name} detail={a.currency === s.currency ? 'Cuenta para ahorrar' : 'Aparte, en otra moneda'} amount={money(a.currentBalance, a.currency)} to="/app/accounts" />)}
      </ul>
      <div className="total"><h2 className="!mt-0 !border-0 !p-0">En total</h2><b className="in text-5xl">{m(s.total)}</b></div>

      <h2 className="with-action">En qué se reparte <button type="button" className="link" onClick={() => setGoal('new')}>Agregar objetivo</button></h2>
      <ul>
        {s.investPercent > 0 && <Line name="Para invertir" detail={`El ${s.investPercent}% de tus ahorros`} amount={m(s.forInvesting)} to="/app/settings/planning" />}
        {s.goals.map((g, index) => (
          <li key={g.id} className="border-b border-border py-2">
            <div className="line border-0 py-0">
              <span>{index + 1}. {g.name}<small>{g.saved >= g.target ? 'Ya lo juntaste' : `Faltan ${m(Math.round((g.target - g.saved) * 100) / 100)} de ${m(g.target)}`}</small></span>
              <b>{m(g.saved)}</b>
            </div>
            <div className="bar"><i style={{ width: `${Math.min(100, (g.saved / g.target) * 100)}%` }} /></div>
            <div className="flex gap-x-6">
              {index > 0 && <button type="button" className="link" disabled={order.isPending} onClick={() => raise(index)}>Dar prioridad</button>}
              <button type="button" className="link" onClick={() => setGoal(g)}>Cambiar</button>
            </div>
          </li>
        ))}
      </ul>
      <p className="soft py-2">{s.goals.length ? 'Se completan en orden: lo que sobra del primero pasa al segundo.' : 'Poné para qué ahorrás y cuánto necesitás. Tus ahorros se reparten en el orden que elijas.'}</p>

      {s.entries.length > 0 && (
        <>
          <h2>Lo que cambiaste a mano</h2>
          <ul>
            {s.entries.map((e) => (
              <li key={e.id} className="line">
                <span>{e.note || (e.amount > 0 ? 'Apartaste más' : 'Usaste ahorro')}<small>{whenName(e.date)}. <button type="button" className="underline" onClick={() => undo.mutate(e.id)}>Borrar</button></small></span>
                <b>{(e.amount > 0 ? '+' : '') + m(e.amount)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-6"><Link className="link" to="/app/investments">Ver tus inversiones</Link></p>

      {adjusting && <EntryForm savings={s} onClose={() => setAdjusting(false)} />}
      {goal && <GoalForm goal={goal === 'new' ? undefined : goal} onClose={() => setGoal(null)} />}
    </div>
  )
}

function EntryForm({ savings: s, onClose }: { savings: SavingsDto; onClose: () => void }) {
  const [use, setUse] = useState(false)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today())
  const total = parseAmount(amount)
  const save = useSave(() => addSavingsEntry({ amount: use ? -total : total, date, note: note.trim() || null }), 'Guardado', { onDone: onClose })
  return (
    <Sheet title="Apartar o usar ahorro" onClose={onClose} onSubmit={() => save.mutate(undefined)} submit={total ? 'Guardar' : 'Falta cuánto'} busy={save.isPending} disabled={!total || !date} error={save.error}
      effect={total > 0 ? <p>{use ? `Tu libre sube ${money(total)}.` : `Tu libre baja ${money(total)}.`} La plata no cambia de cuenta.</p> : <p className="soft">Tenés apartados {money(s.setAside, s.currency)}.</p>}>
      <div className="sentence">
        <label><span className="sr-only">Qué hacés</span><select value={use ? 'yes' : 'no'} onChange={(e) => setUse(e.target.value === 'yes')}><option value="no">Aparto además</option><option value="yes">Uso de lo apartado</option></select></label>
        <AmountField label="" value={amount} onChange={setAmount} autoFocus />
        <label>para <input type="text" autoComplete="off" maxLength={255} placeholder="opcional" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <DateField value={date} onChange={setDate} />
      </div>
    </Sheet>
  )
}

function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(goal ? amountText(goal.target) : '')
  const [sure, setSure] = useState(false)
  const total = parseAmount(target)
  const save = useSave(() => saveGoal({ name: name.trim(), target: total }, goal?.id), 'Objetivo guardado', { onDone: onClose })
  const remove = useSave(() => deleteGoal(goal!.id), 'Objetivo borrado', { onDone: onClose })
  const missing = !name.trim() ? 'para qué es' : !total ? 'cuánto necesitás' : null
  return (
    <Sheet title={goal ? 'Cambiar objetivo' : 'Agregar objetivo'} onClose={onClose} onSubmit={() => save.mutate(undefined)} submit={missing ? `Falta ${missing}` : 'Guardar objetivo'}
      busy={save.isPending || remove.isPending} disabled={missing !== null} error={save.error ?? remove.error}
      onDelete={goal ? () => (sure ? remove.mutate(undefined) : setSure(true)) : undefined} deleteLabel={sure ? 'Sí, borrar. Tus ahorros no cambian' : 'Borrar objetivo'}>
      <div className="sentence">
        <label>Ahorro para <input type="text" autoFocus={!goal} autoComplete="off" maxLength={100} placeholder="un viaje, un auto…" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <AmountField label="y necesito" value={target} onChange={setTarget} />
      </div>
    </Sheet>
  )
}
