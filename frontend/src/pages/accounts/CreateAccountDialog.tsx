import { useState } from 'react'
import { createAccount, updateAccount } from '@/api/accounts'
import type { AccountDto, AccountType } from '@/types/api'
import { AmountField } from '@/components/finance/Fields'
import { Sheet } from '@/components/finance/Sheet'
import { useSave } from '@/hooks/useSave'
import { mainCurrency, parseAmount } from '@/lib/format'

export const ACCOUNT_TYPES: Record<AccountType, string> = {
  BANK: 'Banco',
  DIGITAL_WALLET: 'Billetera virtual',
  CASH: 'Efectivo',
  BROKER: 'Cuenta de inversión',
  CRYPTO: 'Cripto',
  OTHER: 'Otra',
}
const CURRENCIES = ['ARS', 'USD', 'EUR', 'BRL', 'UYU', 'USDT']

interface Props { open: boolean; onOpenChange: (open: boolean) => void; accountToEdit?: AccountDto | null }

export function CreateAccountDialog({ open, onOpenChange, accountToEdit }: Props) {
  return open ? <Form key={accountToEdit?.id} account={accountToEdit} onClose={() => onOpenChange(false)} /> : null
}

function Form({ account, onClose }: { account?: AccountDto | null; onClose: () => void }) {
  const [name, setName] = useState(account?.name ?? '')
  const [type, setType] = useState<AccountType>(account?.type ?? 'BANK')
  const [currency, setCurrency] = useState(account?.currency ?? mainCurrency())
  const [balance, setBalance] = useState('')
  const [savings, setSavings] = useState(account?.savings ?? false)
  const [counts, setCounts] = useState(account?.includeInNetWorth ?? true)
  const save = useSave(() => {
    const data = { name: name.trim(), type, savings, includeInNetWorth: counts }
    return account ? updateAccount(account.id, data) : createAccount({ ...data, currency, initialBalance: parseAmount(balance) })
  }, account ? 'Cuenta corregida' : 'Cuenta agregada', { onDone: onClose })

  return (
    <Sheet
      title={account ? 'Corregir cuenta' : 'Agregar cuenta'}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit={name.trim() ? 'Guardar cuenta' : 'Falta el nombre'}
      busy={save.isPending}
      disabled={!name.trim()}
      error={save.error}
      effect={<p>{savings ? 'Lo que hay acá son tus ahorros: no cuenta en tu libre.' : 'Lo que hay acá cuenta en tu libre hasta cobrar.'}</p>}
    >
      <div className="sentence">
        <label>Se llama <input type="text" autoFocus maxLength={100} autoComplete="off" placeholder="Banco, efectivo…" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>
          y es <select value={type} onChange={(e) => {
            const next = e.target.value as AccountType
            setType(next)
            if (!account) setSavings(next === 'BROKER' || next === 'CRYPTO')
          }}>
            {Object.entries(ACCOUNT_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {!account && (
          <>
            <label>en <select value={currency} onChange={(e) => setCurrency(e.target.value)}>{[...new Set([...CURRENCIES, currency])].map((c) => <option key={c}>{c}</option>)}</select></label>
            <AmountField label="Hoy tiene" currency={currency} value={balance} onChange={setBalance} />
          </>
        )}
        <label>
          y la uso <select value={savings ? 'yes' : 'no'} onChange={(e) => setSavings(e.target.value === 'yes')}>
            <option value="no">para todos los días</option>
            <option value="yes">para ahorrar</option>
          </select>
        </label>
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="h-5 w-5" checked={counts} onChange={(e) => setCounts(e.target.checked)} />
        Sumarla en mi patrimonio
      </label>
    </Sheet>
  )
}
