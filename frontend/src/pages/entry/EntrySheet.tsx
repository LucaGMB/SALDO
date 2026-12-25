import { useEntry, type EntryKind } from '@/store/entryStore'
import { ExpenseForm } from './ExpenseForm'
import { IncomeForm, TransferForm } from './MoneyForms'

const KINDS: [EntryKind, string][] = [['expense', 'Un gasto'], ['income', 'Un ingreso'], ['transfer', 'Entre mis cuentas']]

export function EntrySheet() {
  const { entry, open, close } = useEntry()
  if (!entry) return null
  const kinds = entry.expenseId || entry.movement ? undefined : (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">Qué querés cargar</legend>
      {KINDS.map(([kind, label]) => (
        <label key={kind} className="pick">
          <input type="radio" name="kind" checked={entry.kind === kind} onChange={() => open({ kind })} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  )
  if (entry.kind === 'expense') return <ExpenseForm key={entry.expenseId} expenseId={entry.expenseId} onClose={close} kinds={kinds} />
  if (entry.kind === 'income') return <IncomeForm key={entry.movement?.id} movement={entry.movement} startAsSalary={entry.salary} onClose={close} kinds={kinds} />
  return <TransferForm key={entry.movement?.id} movement={entry.movement} onClose={close} kinds={kinds} />
}
