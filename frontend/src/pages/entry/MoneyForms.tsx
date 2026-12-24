import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPlanningSettings, type ActivityDto } from '@/api/finance'
import { createMovement, deleteMovement, updateMovement } from '@/api/movements'
import { AccountField, AmountField, CategoryField, DateField, useAccounts } from '@/components/finance/Fields'
import { Sheet } from '@/components/finance/Sheet'
import { useSave } from '@/hooks/useSave'
import { amountText, mainCurrency, money, parseAmount, today } from '@/lib/format'

interface Props { movement?: ActivityDto; onClose: () => void; kinds?: ReactNode }

function useDelete(movement: ActivityDto | undefined, onClose: () => void) {
  const [sure, setSure] = useState(false)
  const remove = useSave(() => deleteMovement(movement!.id), 'Borrado', { onDone: onClose })
  return {
    remove,
    onDelete: movement ? () => (sure ? remove.mutate(undefined) : setSure(true)) : undefined,
    deleteLabel: sure ? 'Sí, borrar' : 'Borrar',
  }
}

/** Income, or an old plain expense being corrected. */
export function IncomeForm({ movement, onClose, kinds, startAsSalary = false }: Props & { startAsSalary?: boolean }) {
  const accounts = useAccounts()
  const [amount, setAmount] = useState(movement ? amountText(movement.amount) : '')
  const [description, setDescription] = useState(movement?.description ?? '')
  const [salary, setSalary] = useState(movement?.salary ?? startAsSalary)
  const [accountId, setAccountId] = useState(movement?.accountId ?? '')
  const [categoryId, setCategoryId] = useState(movement?.categoryId ?? '')
  const [date, setDate] = useState(movement?.date ?? today())
  const { data: settings } = useQuery({ queryKey: ['planning', 'settings'], queryFn: getPlanningSettings })
  const outgoing = movement?.kind === 'OLD_EXPENSE'

  const account = accounts.find((a) => a.id === accountId) ?? (movement ? undefined : accounts.find((a) => !a.savings))
  const total = parseAmount(amount)
  const name = description.trim() || (salary ? 'Sueldo' : '')
  const missing = !total ? 'cuánto fue' : !name ? 'de qué fue' : !account ? 'en qué cuenta' : !date ? 'qué día fue' : null

  const save = useSave(() => {
    const payload = {
      type: outgoing ? 'EXPENSE' as const : 'INCOME' as const,
      amount: total, currency: account!.currency, accountId: account!.id,
      categoryId: categoryId || null, date, description: name, salary: !outgoing && salary,
    }
    return movement ? updateMovement(movement.id, payload) : createMovement(payload)
  }, movement ? 'Corregido' : 'Ingreso guardado', { onDone: onClose })
  const { remove, onDelete, deleteLabel } = useDelete(movement, onClose)

  const percent = settings?.savingsPercent ?? 0
  const saved = account && account.currency === mainCurrency() && !account.savings ? Math.round(total * percent) / 100 : 0
  return (
    <Sheet
      title={outgoing ? 'Corregir gasto anterior' : movement ? 'Corregir ingreso' : 'Cargar'}
      tall={!movement}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit={missing ? `Falta ${missing}` : movement ? 'Guardar cambios' : 'Guardar ingreso'}
      busy={save.isPending || remove.isPending}
      disabled={missing !== null}
      error={save.error ?? remove.error}
      onDelete={onDelete}
      deleteLabel={deleteLabel}
      effect={!movement && total > 0 && account ? (
        <>
          {salary && <p>Con este sueldo empieza un período nuevo.</p>}
          {account.savings ? <p>Entra directo a tus ahorros.</p>
            : account.currency !== mainCurrency() ? <p>Se muestra aparte, porque está en otra moneda.</p>
              : (
                <>
                  <p>{saved > 0 ? `Apartás ${money(saved)} para ahorrar, el ${percent}%.` : 'No apartás nada para ahorrar.'}</p>
                  <div className="change"><span>A tu libre se suman</span><b>{money(Math.round((total - saved) * 100) / 100)}</b></div>
                </>
              )}
        </>
      ) : undefined}
    >
      {kinds}
      <div className="sentence">
        <AmountField label={outgoing ? 'Fueron' : 'Entraron'} currency={account?.currency} value={amount} onChange={setAmount} autoFocus={!movement} />
        {!outgoing && (
          <label>
            <span className="sr-only">Es el sueldo u otro ingreso</span>
            <select value={salary ? 'yes' : 'no'} onChange={(e) => setSalary(e.target.value === 'yes')}>
              <option value="yes">de mi sueldo</option>
              <option value="no">de otro ingreso</option>
            </select>
          </label>
        )}
        {(!salary || outgoing) && (
          <label>
            {outgoing ? 'en' : 'por'} <input type="text" autoComplete="off" maxLength={255} placeholder="un trabajo, una venta…" value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
        )}
        <AccountField label={outgoing ? 'con' : 'a'} value={account?.id ?? ''} onChange={setAccountId} />
        {(!salary || outgoing) && <CategoryField required={!!movement} type={outgoing ? 'EXPENSE' : 'INCOME'} label="y va en" value={categoryId} onChange={setCategoryId} />}
        <DateField value={date} onChange={setDate} />
      </div>
      {!movement && !salary && <p className="soft">Si alguien te devuelve plata, anotalo desde Deudas: no es un ingreso.</p>}
    </Sheet>
  )
}

export function TransferForm({ movement, onClose, kinds }: Props) {
  const accounts = useAccounts()
  const [amount, setAmount] = useState(movement ? amountText(movement.amount) : '')
  const [received, setReceived] = useState(movement?.exchangeRate ? amountText(Math.round(movement.amount * movement.exchangeRate * 100) / 100) : '')
  const [fromId, setFromId] = useState(movement?.accountId ?? '')
  const [toId, setToId] = useState(movement?.destinationAccountId ?? '')
  const [date, setDate] = useState(movement?.date ?? today())

  const from = accounts.find((a) => a.id === fromId)
  const to = accounts.find((a) => a.id === toId)
  const exchange = from && to && from.currency !== to.currency
  const total = parseAmount(amount)
  const arrived = parseAmount(received)
  const missing = !total ? 'cuánto fue' : !from ? 'de qué cuenta salió' : !to ? 'a qué cuenta fue' : exchange && !arrived ? 'cuánto llegó' : !date ? 'qué día fue' : null

  const save = useSave(() => {
    const payload = {
      type: 'TRANSFER' as const,
      amount: total, currency: from!.currency, accountId: fromId, destinationAccountId: toId, date,
      description: movement?.description ?? `De ${from!.name} a ${to!.name}`,
      // The server reads a missing rate as "leave it as it is".
      exchangeRate: exchange ? arrived / total : 1,
    }
    return movement ? updateMovement(movement.id, payload) : createMovement(payload)
  }, movement ? 'Corregido' : 'Pase guardado', { onDone: onClose })
  const { remove, onDelete, deleteLabel } = useDelete(movement, onClose)

  return (
    <Sheet
      title={movement ? 'Corregir pase entre cuentas' : 'Cargar'}
      tall={!movement}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit={missing ? `Falta ${missing}` : movement ? 'Guardar cambios' : 'Guardar pase'}
      busy={save.isPending || remove.isPending}
      disabled={missing !== null}
      error={save.error ?? remove.error}
      onDelete={onDelete}
      deleteLabel={deleteLabel}
      effect={from && to && total > 0 ? (
        <p>{to.savings && !from.savings ? 'Cuenta como ahorro: primero usa lo que ya tenías apartado.'
          : from.savings && !to.savings ? 'Sale de tus ahorros y vuelve a tus cuentas de todos los días.'
            : 'No es un gasto ni un ingreso: tu libre queda igual.'}</p>
      ) : <p className="soft">Saldo solo lo anota. La transferencia la hacés vos en tu banco.</p>}
    >
      {kinds}
      <div className="sentence">
        <AmountField label="Pasé" currency={from?.currency} value={amount} onChange={setAmount} autoFocus={!movement} />
        <AccountField label="de" value={fromId} onChange={setFromId} exclude={toId} />
        <AccountField label="a" value={toId} onChange={setToId} exclude={fromId} />
        {exchange && <AmountField label="y llegaron" currency={to.currency} value={received} onChange={setReceived} />}
        <DateField value={date} onChange={setDate} />
      </div>
    </Sheet>
  )
}
