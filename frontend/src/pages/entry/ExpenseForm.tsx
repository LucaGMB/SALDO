import { useEffect, useState, type ReactNode } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { deleteExpense, getExpense, getSummary, previewExpense, saveExpense, type ExpenseDto, type ExpenseRequest } from '@/api/finance'
import { AddByName, AmountField, CategoryField, contactName, DateField, MethodField, methodOf, readMethod, useAccounts, useAddContact, useCards, useContacts } from '@/components/finance/Fields'
import { Sheet } from '@/components/finance/Sheet'
import { useSave } from '@/hooks/useSave'
import { amountText, currencySymbol, errorMessage, money, parseAmount, today } from '@/lib/format'
import { explainExpense } from './explain'

const LAST_METHOD = 'saldo-last-method'
const INSTALLMENTS = [...Array.from({ length: 24 }, (_, i) => i + 1), 30, 36, 48, 60]

interface Props { expenseId?: string; onClose: () => void; kinds?: ReactNode }

export function ExpenseForm({ expenseId, onClose, kinds }: Props) {
  const { data: expense, error } = useQuery({ queryKey: ['expense', expenseId], queryFn: () => getExpense(expenseId!), enabled: !!expenseId })
  if (expenseId && !expense) {
    return (
      <Sheet title="Gasto" onClose={onClose} onSubmit={() => {}} submit="Guardar cambios" disabled error={error}>
        {!error && <p className="soft" role="status">Cargando…</p>}
      </Sheet>
    )
  }
  return <Form expense={expense} onClose={onClose} kinds={kinds} />
}

function initial(e?: ExpenseDto) {
  const others = e?.participants ?? []
  const uneven = others.some((p) => p.amount !== others[0].amount) || (e != null && others.length > 0 && Math.abs(e.myShare - others[0].amount) >= 1)
  return {
    amount: e ? amountText(e.totalAmount) : '',
    description: e?.description ?? '',
    categoryId: e?.categoryId ?? '',
    shared: others.length > 0,
    people: others.map((p) => p.contactId),
    uneven,
    parts: Object.fromEntries(others.map((p) => [p.contactId, amountText(p.amount)])) as Record<string, string>,
    owesMe: others.filter((p) => p.owesMe).map((p) => p.contactId),
    paidBy: e?.paidByContactId ?? '',
    method: e ? methodOf(e) : '',
    installments: e?.installmentCount ?? 1,
    paidInstallments: e?.paidInstallments ?? 0,
    // Only sent when edited, so correcting a description never moves the due dates.
    firstDueDate: '',
    date: e?.date ?? today(),
  }
}

function Form({ expense, onClose, kinds }: { expense?: ExpenseDto; onClose: () => void; kinds?: ReactNode }) {
  const [form, setForm] = useState(() => initial(expense))
  const [addingPerson, setAddingPerson] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }))

  const accounts = useAccounts()
  const cards = useCards()
  const { data: summary } = useQuery({ queryKey: ['planning', 'summary'], queryFn: getSummary })
  const contacts = useContacts()
  const addContact = useAddContact()
  const nameOf = (id: string) => {
    const contact = contacts.find((c) => c.id === id)
    return contact ? contactName(contact) : expense?.participants.find((p) => p.contactId === id)?.name ?? ''
  }

  // The last way of paying is the most likely one.
  const methods = [...accounts.filter((a) => !a.savings).map((a) => `account:${a.id}`), ...cards.map((c) => `card:${c.id}`)]
  const remembered = localStorage.getItem(LAST_METHOD) ?? ''
  const method = form.method || (methods.includes(remembered) ? remembered : methods[0] ?? '')
  const paid = readMethod(method)
  const paidBy = form.shared ? form.paidBy : ''
  const currency = paidBy ? undefined
    : (paid.accountId ? accounts.find((a) => a.id === paid.accountId)?.currency : cards.find((c) => c.id === paid.cardId)?.currency) ?? undefined
  const byCard = !paidBy && paid.cardId !== null
  const people = form.shared ? [...new Set([...form.people, ...(paidBy ? [paidBy] : [])])] : []
  const total = parseAmount(form.amount)

  const request: ExpenseRequest = {
    description: form.description.trim(),
    totalAmount: total,
    date: form.date,
    categoryId: form.categoryId || null,
    accountId: paidBy ? null : paid.accountId,
    cardId: paidBy ? null : paid.cardId,
    paidByContactId: paidBy || null,
    installments: byCard ? form.installments : 1,
    paidInstallments: byCard && (!expense || form.paidInstallments !== expense.paidInstallments) ? Math.min(form.paidInstallments, form.installments) : null,
    firstDueDate: byCard && form.firstDueDate ? form.firstDueDate : null,
    participants: people.map((id) => ({
      contactId: id,
      amount: form.uneven ? parseAmount(form.parts[id] ?? '') : null,
      owesMe: id !== paidBy && (!paidBy || form.owesMe.includes(id)),
    })),
    allowDuplicate: false,
  }

  const missing = !total ? 'cuánto fue'
    : !request.description ? 'en qué fue'
      : form.shared && !people.length ? 'con quién lo compartiste'
        : !paidBy && !method ? 'con qué pagaste'
          : !form.date ? 'qué día fue' : null
  const previewKey = useDebounced(JSON.stringify({ ...request, description: request.description || 'Gasto' }))
  const canPreview = total > 0 && !!form.date && (!form.shared || people.length > 0) && (!!paidBy || !!method)
  const preview = useQuery({
    queryKey: ['expense-preview', expense?.id, previewKey],
    queryFn: () => previewExpense(JSON.parse(previewKey) as ExpenseRequest, expense?.id),
    enabled: canPreview,
    placeholderData: keepPreviousData,
    staleTime: 0,
    retry: false,
  })

  const save = useSave((allowDuplicate: boolean) => saveExpense({ ...request, allowDuplicate }, expense?.id),
    expense ? 'Gasto corregido' : 'Gasto guardado', {
      onDone: () => {
        if (!paidBy) localStorage.setItem(LAST_METHOD, method)
        onClose()
      },
    })
  const remove = useSave(() => deleteExpense(expense!.id), 'Gasto borrado', { onDone: onClose })
  const duplicate = (save.error as { response?: { status?: number } } | null)?.response?.status === 409

  const data = canPreview && !preview.isError ? preview.data : undefined
  const effect = data ? (
    <>
      {explainExpense(data.expense, data.nextDueAfter, summary?.nextDueTotal).map((sentence) => <p key={sentence}>{sentence}</p>)}
      <div className="change">
        <span>{data.freeBefore === data.freeAfter ? 'Tu libre sigue en' : `Tu libre pasa de ${money(data.freeBefore)} a`}</span>
        <b className={data.freeAfter < 0 ? 'bad' : undefined}>{money(data.freeAfter)}</b>
      </div>
    </>
  ) : canPreview && preview.isError ? <p className="bad">{errorMessage(preview.error)}</p>
    : <p className="soft">Completá la frase y te muestro cómo queda tu libre.</p>

  return (
    <Sheet
      title={expense ? 'Corregir gasto' : 'Cargar'}
      tall
      onClose={onClose}
      onSubmit={() => save.mutate(duplicate)}
      submit={duplicate ? 'Guardar igual' : missing ? `Falta ${missing}` : expense ? 'Guardar cambios' : 'Guardar gasto'}
      busy={save.isPending || remove.isPending}
      disabled={missing !== null}
      error={save.error ?? remove.error}
      effect={effect}
      onDelete={expense ? () => (confirmDelete ? remove.mutate(undefined) : setConfirmDelete(true)) : undefined}
      deleteLabel={confirmDelete ? 'Sí, borrar el gasto y lo que se debe por él' : 'Borrar gasto'}
    >
      {kinds}
      <div className="sentence" onChange={() => save.isError && save.reset()}>
        <AmountField label="Fueron" currency={currency} value={form.amount} autoFocus={!expense} onChange={(amount) => set({ amount })} />
        <label>
          en <input type="text" autoComplete="off" maxLength={255} placeholder="pan, cena…" value={form.description} onChange={(e) => set({ description: e.target.value })} />
        </label>
        <CategoryField type="EXPENSE" label="y va en" value={form.categoryId} onChange={(categoryId) => set({ categoryId })} />
        <label>
          <span className="sr-only">Fue solo mío o compartido</span>
          <select value={form.shared ? 'yes' : 'no'} onChange={(e) => set({ shared: e.target.value === 'yes' })}>
            <option value="no">Fue solo mío</option>
            <option value="yes">Lo compartí</option>
          </select>
        </label>

        {form.shared && (
          <>
            <fieldset>
              <legend className="sr-only">Con quién</legend>
              con
              {[...contacts.map((c) => c.id), ...people.filter((id) => !contacts.some((c) => c.id === id))].map((id) => (
                <label key={id} className="pick">
                  <input
                    type="checkbox"
                    checked={people.includes(id)}
                    onChange={(e) => set({
                      people: e.target.checked ? [...form.people, id] : form.people.filter((p) => p !== id),
                      paidBy: !e.target.checked && form.paidBy === id ? '' : form.paidBy,
                    })}
                  />
                  <span>{nameOf(id)}</span>
                </label>
              ))}
              {addingPerson ? (
                <AddByName
                  label="Nombre de la persona"
                  placeholder="nombre"
                  onCancel={() => setAddingPerson(false)}
                  onAdd={async (name) => {
                    const id = await addContact(name)
                    set({ people: [...form.people, id] })
                    setAddingPerson(false)
                  }}
                />
              ) : <button type="button" className="link" onClick={() => setAddingPerson(true)}>Otra persona</button>}
            </fieldset>
            {people.length > 0 && (
              <label>
                <span className="sr-only">Cómo se reparte</span>
                <select value={form.uneven ? 'no' : 'yes'} onChange={(e) => set({ uneven: e.target.value === 'no' })}>
                  <option value="yes">en partes iguales</option>
                  <option value="no">en partes distintas</option>
                </select>
              </label>
            )}
            {form.uneven && people.map((id) => (
              <label key={id}>
                {nameOf(id)} {currencySymbol(currency)}{' '}
                <input type="text" inputMode="decimal" autoComplete="off" placeholder="0" value={form.parts[id] ?? ''} onChange={(e) => set({ parts: { ...form.parts, [id]: e.target.value } })} />
              </label>
            ))}
            {form.uneven && total > 0 && people.length > 0 && (
              <span className="soft">y a mí me quedan {money(Math.round((total - people.reduce((sum, id) => sum + parseAmount(form.parts[id] ?? ''), 0)) * 100) / 100, currency)}</span>
            )}
            <label>
              y <span className="sr-only">quién pagó</span>
              <select value={form.paidBy} onChange={(e) => set({ paidBy: e.target.value })}>
                <option value="">pagué yo</option>
                {people.map((id) => <option key={id} value={id}>pagó {nameOf(id)}</option>)}
              </select>
            </label>
          </>
        )}

        {paidBy ? people.filter((id) => id !== paidBy).map((id) => (
          <label key={id}>
            <span className="sr-only">A quién le devuelve {nameOf(id)}</span>
            {nameOf(id)}{' '}
            <select
              value={form.owesMe.includes(id) ? 'me' : 'payer'}
              onChange={(e) => set({ owesMe: e.target.value === 'me' ? [...form.owesMe, id] : form.owesMe.filter((p) => p !== id) })}
            >
              <option value="payer">arregla con {nameOf(paidBy)}</option>
              <option value="me">me lo devuelve a mí</option>
            </select>
          </label>
        )) : <MethodField label="con" value={method} onChange={(value) => set({ method: value })} />}

        {byCard && (
          <label>
            en <span className="sr-only">cuántas cuotas</span>
            <select value={form.installments} onChange={(e) => set({ installments: Number(e.target.value) })}>
              {[...new Set([...INSTALLMENTS, form.installments])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n === 1 ? '1 pago' : `${n} cuotas`}</option>)}
            </select>
          </label>
        )}
        <DateField value={form.date} onChange={(date) => set({ date })} />
      </div>

      {byCard && (
        <details>
          <summary className="link soft cursor-pointer">Ya venía pagándola, o vence otro día</summary>
          <div className="sentence mt-2">
            <label>
              Ya pagué{' '}
              <select value={Math.min(form.paidInstallments, form.installments)} onChange={(e) => set({ paidInstallments: Number(e.target.value) })}>
                {Array.from({ length: form.installments + 1 }, (_, n) => <option key={n} value={n}>{n === 0 ? 'ninguna' : n}</option>)}
              </select>
            </label>
            <DateField label="y la primera vence el" value={form.firstDueDate || expense?.installments[0]?.dueDate || ''} onChange={(firstDueDate) => set({ firstDueDate })} />
          </div>
        </details>
      )}
    </Sheet>
  )
}

function useDebounced(value: string): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 250)
    return () => clearTimeout(timer)
  }, [value])
  return settled
}
