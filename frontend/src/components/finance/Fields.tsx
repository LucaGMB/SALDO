import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listAccounts } from '@/api/accounts'
import { listCards } from '@/api/cards'
import { createCategory, listCategories } from '@/api/categories'
import { createContact, listContacts } from '@/api/contacts'
import { currencySymbol, errorMessage, money } from '@/lib/format'
import { toast } from '@/hooks/useToast'
import type { AccountDto, CategoryType, ContactDto } from '@/types/api'

export const useAccounts = () => useQuery({ queryKey: ['accounts'], queryFn: () => listAccounts(false) }).data ?? []
export const useCards = () => useQuery({ queryKey: ['cards'], queryFn: listCards }).data ?? []

export const useContacts = () =>
  useQuery({ queryKey: ['contacts', 'all'], queryFn: () => listContacts({ size: 100, sort: 'firstName,asc' }) }).data?.content ?? []
export const contactName = (c: ContactDto) => c.nickname || [c.firstName, c.lastName].filter(Boolean).join(' ')

/** For someone who only needs a name to share an expense. */
export function useAddContact() {
  const queryClient = useQueryClient()
  return async (name: string) => {
    const created = await createContact({ firstName: name, lastName: null, nickname: null, email: null, phone: null, notes: null, autoAcceptDebts: false })
    await queryClient.invalidateQueries({ queryKey: ['contacts'] })
    return created.id
  }
}

export function PersonField({ label, value, onChange }: { label: string; value: string; onChange: (id: string) => void }) {
  const contacts = useContacts()
  const addContact = useAddContact()
  const [adding, setAdding] = useState(false)
  if (adding) {
    return (
      <span className="max-w-full">
        {label}{' '}
        <AddByName label="Nombre de la persona" placeholder="nombre" onCancel={() => setAdding(false)} onAdd={async (name) => {
          onChange(await addContact(name))
          setAdding(false)
        }} />
      </span>
    )
  }
  return (
    <label>
      {label}{' '}
      <select value={value} onChange={(e) => (e.target.value === 'new' ? setAdding(true) : onChange(e.target.value))}>
        {!value && <option value="">elegí a quién</option>}
        {contacts.map((c) => <option key={c.id} value={c.id}>{contactName(c)}</option>)}
        <option value="new">Otra persona…</option>
      </select>
    </label>
  )
}

export function AmountField({ label, value, onChange, currency, autoFocus }: { label: string; value: string; onChange: (value: string) => void; currency?: string; autoFocus?: boolean }) {
  return (
    <label>
      {label} {currencySymbol(currency)}{' '}
      <input type="text" inputMode="decimal" autoComplete="off" placeholder="0" autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function DateField({ label = 'el', value, onChange, max, min }: { label?: string; value: string; onChange: (value: string) => void; max?: string; min?: string }) {
  return (
    <label>
      {label} <input type="date" value={value} max={max} min={min} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function AccountField({ label, value, onChange, exclude, only }: { label: string; value: string; onChange: (id: string) => void; exclude?: string; only?: (account: AccountDto) => boolean }) {
  const accounts = useAccounts().filter((a) => a.id !== exclude && (!only || only(a)))
  return (
    <label>
      {label}{' '}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {!accounts.some((a) => a.id === value) && <option value="">elegí una cuenta</option>}
        {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    </label>
  )
}

/** Values are "account:<id>" or "card:<id>". */
export function MethodField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const accounts = useAccounts()
  const cards = useCards()
  return (
    <label>
      {label}{' '}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {value === '' && <option value="">elegí con qué</option>}
        {accounts.length > 0 && (
          <optgroup label="Cuentas">
            {accounts.map((a) => <option key={a.id} value={`account:${a.id}`}>{a.name} ({money(a.currentBalance, a.currency)})</option>)}
          </optgroup>
        )}
        {cards.length > 0 && (
          <optgroup label="Tarjetas">
            {cards.map((c) => <option key={c.id} value={`card:${c.id}`}>{c.name}</option>)}
          </optgroup>
        )}
      </select>
    </label>
  )
}

export function readMethod(value: string): { accountId: string | null; cardId: number | null } {
  const [kind, id] = value.split(':')
  return { accountId: kind === 'account' ? id : null, cardId: kind === 'card' ? Number(id) : null }
}

export const methodOf = (item: { accountId: string | null; cardId: number | null }) =>
  item.accountId ? `account:${item.accountId}` : item.cardId ? `card:${item.cardId}` : ''

/** Creates something from a short name without leaving the sentence. */
export function AddByName({ label, placeholder, onAdd, onCancel }: { label: string; placeholder: string; onAdd: (name: string) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  async function add() {
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      await onAdd(name.trim())
    } catch (error) {
      toast({ title: errorMessage(error), variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-2.5">
      <input
        type="text"
        autoFocus
        aria-label={label}
        placeholder={placeholder}
        maxLength={100}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          void add()
        }}
      />
      <button type="button" className="link" disabled={busy} onClick={() => void add()}>Agregar</button>
      <button type="button" className="link soft" onClick={onCancel}>No</button>
    </span>
  )
}

export function CategoryField({ type, label, value, onChange, required }: { type: CategoryType; label: string; value: string; onChange: (id: string) => void; required?: boolean }) {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const { data: categories = [] } = useQuery({ queryKey: ['categories', type], queryFn: () => listCategories(type) })
  if (adding) {
    return (
      <span className="max-w-full">
        {label}{' '}
        <AddByName
          label="Nombre de la categoría"
          placeholder="nueva categoría"
          onCancel={() => setAdding(false)}
          onAdd={async (name) => {
            const created = await createCategory({ name, type })
            await queryClient.invalidateQueries({ queryKey: ['categories'] })
            onChange(created.id)
            setAdding(false)
          }}
        />
      </span>
    )
  }
  return (
    <label>
      {label}{' '}
      <select value={value} onChange={(e) => (e.target.value === 'new' ? setAdding(true) : onChange(e.target.value))}>
        {!(required && value) && <option value="">Sin categoría</option>}
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        <option value="new">Nueva categoría…</option>
      </select>
    </label>
  )
}
