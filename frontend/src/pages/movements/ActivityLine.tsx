import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ActivityDto } from '@/api/finance'
import { deleteMovement } from '@/api/movements'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Line } from '@/components/finance/Lines'
import { useSave } from '@/hooks/useSave'
import { useEntry } from '@/store/entryStore'
import { money, whenName } from '@/lib/format'

export function describe(a: ActivityDto): string {
  const m = (n: number) => money(n, a.currency)
  const parts = [whenName(a.date)]
  if (a.kind === 'TRANSFER') parts.push(`de ${a.methodName} a ${a.destinationName}`)
  else if (a.paidByName) parts.push(`pagó ${a.paidByName}`)
  else if (a.methodName) parts.push(a.incoming ? `a ${a.methodName}` : `con ${a.methodName}`)
  if (a.installmentCount > 1) parts.push(`en ${a.installmentCount} cuotas`)
  if (a.kind === 'EXPENSE' && a.myShare !== a.amount) parts.push(`tu parte es ${m(a.myShare)}`)
  if (a.salary) parts.push('sueldo')
  return parts.join(', ')
}

/** Opens whatever corrects that movement: its form, its debt, or undoing a card payment. */
export function ActivityLine({ item }: { item: ActivityDto }) {
  const navigate = useNavigate()
  const openEntry = useEntry((s) => s.open)
  const [undoing, setUndoing] = useState(false)
  const undo = useSave(() => deleteMovement(item.id), 'Pago deshecho', { onDone: () => setUndoing(false), toastError: true })

  function open() {
    if (item.kind === 'EXPENSE') openEntry({ kind: 'expense', expenseId: item.id })
    else if (item.kind === 'TRANSFER') openEntry({ kind: 'transfer', movement: item })
    else if (item.kind === 'DEBT') navigate(`/app/debts/${item.debtId}`)
    else if (item.kind === 'CARD_PAYMENT') setUndoing(true)
    else openEntry({ kind: 'income', movement: item })
  }

  const sign = item.kind === 'TRANSFER' || item.paidByName ? '' : item.incoming ? '+' : '−'
  return (
    <>
      <Line name={item.description} detail={describe(item)} amount={sign + money(item.amount, item.currency)} tone={item.incoming ? 'in' : undefined} onClick={open} />
      {undoing && (
        <ConfirmDialog
          open
          onOpenChange={setUndoing}
          title="¿Deshacer este pago?"
          description={`Vuelven ${money(item.amount, item.currency)} a ${item.methodName} y el resumen queda sin pagar. No cambia nada en tu banco.`}
          confirmLabel="Deshacer pago"
          loading={undo.isPending}
          onConfirm={() => undo.mutate(undefined)}
        />
      )}
    </>
  )
}
