import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getActivity, type ActivityDto } from '@/api/finance'
import { exportMovementsCsv } from '@/api/movements'
import { useAccounts, useCards } from '@/components/finance/Fields'
import { Loading } from '@/components/finance/Lines'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/hooks/useToast'
import { errorMessage, isoDate, mainCurrency, money, monthName } from '@/lib/format'
import { ActivityLine } from './ActivityLine'

const FILTERS: Record<string, (a: ActivityDto) => boolean> = {
  Todo: () => true,
  Gastos: (a) => a.kind === 'EXPENSE' || a.kind === 'OLD_EXPENSE',
  Ingresos: (a) => a.kind === 'INCOME',
  'Pases entre cuentas': (a) => a.kind === 'TRANSFER',
  'Pagos y devoluciones': (a) => a.kind === 'DEBT' || a.kind === 'CARD_PAYMENT',
}
const plain = (text: string) => text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '')

export default function MovementsPage() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('Todo')
  const [method, setMethod] = useState('')
  const names = [...useAccounts().map((a) => a.name), ...useCards().map((c) => c.name)]
  const start = isoDate(month)
  const end = isoDate(new Date(month.getFullYear(), month.getMonth() + 1, 0))
  const { data, isError, refetch } = useQuery({ queryKey: ['activity', start], queryFn: () => getActivity(start, end) })

  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))
  const words = plain(search).split(/\s+/).filter(Boolean)
  const items = (data ?? []).filter((a) => {
    const text = plain([a.description, a.categoryName, a.methodName, a.destinationName, a.paidByName, a.notes].filter(Boolean).join(' '))
    return FILTERS[filter](a) && (!method || a.methodName === method || a.destinationName === method) && words.every((w) => text.includes(w))
  })
  const main = items.filter((a) => a.currency === mainCurrency())
  const income = main.filter(FILTERS.Ingresos).reduce((sum, a) => sum + a.amount, 0)
  const bought = main.filter(FILTERS.Gastos).reduce((sum, a) => sum + a.myShare, 0)

  async function download() {
    try {
      const url = URL.createObjectURL(await exportMovementsCsv({ startDate: start, endDate: end }))
      const link = document.createElement('a')
      link.href = url
      link.download = `movimientos-${start.slice(0, 7)}.csv`
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      toast({ title: errorMessage(error), variant: 'destructive' })
    }
  }

  return (
    <div className="page">
      <header>
        <h1>Movimientos</h1>
        <div className="flex items-center">
          <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Mes anterior" onClick={() => move(-1)}><ChevronLeft /></Button>
          <span className="min-w-36 text-center font-bold" aria-live="polite">{monthName(month)}</span>
          <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Mes siguiente" onClick={() => move(1)}><ChevronRight /></Button>
        </div>
      </header>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr]">
        <Input type="search" aria-label="Buscar movimientos" placeholder="Buscar pan, Ana, casa…" className="col-span-2 h-11 text-base sm:col-span-1" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Tipo de movimiento" className="h-11 min-w-0 border border-input bg-background px-2" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {Object.keys(FILTERS).map((f) => <option key={f}>{f}</option>)}
        </select>
        <select aria-label="Cuenta o tarjeta" className="h-11 min-w-0 border border-input bg-background px-2" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">Todas las cuentas</option>
          {[...new Set(names)].map((n) => <option key={n}>{n}</option>)}
        </select>
      </div>

      {!data ? <Loading failed={isError} retry={() => void refetch()} /> : (
        <>
          <p className="soft border-b-4 border-border pb-2">
            Entraron {money(income)}. Compraste por {money(bought)}, contando solo tu parte y las compras en cuotas enteras.
          </p>
          <ul>{items.map((a) => <ActivityLine key={a.kind + a.id} item={a} />)}</ul>
          {items.length === 0 && (
            <p className="py-6">{data.length === 0 ? 'No hay movimientos en este mes.' : 'Ningún movimiento coincide con lo que buscás.'}</p>
          )}
          <button type="button" className="link soft mt-4" onClick={() => void download()}>Bajar los movimientos de tus cuentas en CSV</button>
        </>
      )}
    </div>
  )
}
