import { useState } from 'react'
import { createCard, deleteCard, updateCard } from '@/api/cards'
import type { CardDto } from '@/types/api'
import { DateField, useCards } from '@/components/finance/Fields'
import { Line } from '@/components/finance/Lines'
import { Sheet } from '@/components/finance/Sheet'
import { Button } from '@/components/ui/button'
import { useSave } from '@/hooks/useSave'
import { dayName, mainCurrency } from '@/lib/format'

export default function CardsPage() {
  const cards = useCards()
  const [editing, setEditing] = useState<CardDto | 'new' | null>(null)
  return (
    <div className="page !mx-0">
      <header>
        <h2 className="!mt-0 !border-0 !p-0 !text-2xl">Tarjetas</h2>
        <Button className="h-11 text-base font-bold" onClick={() => setEditing('new')}>Agregar tarjeta</Button>
      </header>
      <ul>
        {cards.map((c) => (
          <Line key={c.id} name={c.name} onClick={() => setEditing(c)} amount={<span className="link">Cambiar</span>}
            detail={c.closingDay && c.dueDay ? `Cierra el ${c.closingDay} y vence el ${c.dueDay}` : c.currentDueDate ? `Vence el ${dayName(c.currentDueDate)}` : 'Falta decir cuándo cierra y cuándo vence'} />
        ))}
      </ul>
      {cards.length === 0 && <p>Agregá tu tarjeta con su día de cierre y de vencimiento. Con eso Saldo sabe en qué resumen cae cada compra.</p>}
      <p className="soft mt-3">Saldo no necesita el número de la tarjeta.</p>
      {editing && <CardSheet card={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function CardSheet({ card, onClose }: { card?: CardDto; onClose: () => void }) {
  const [name, setName] = useState(card?.name ?? '')
  const [currency, setCurrency] = useState(card?.currency ?? mainCurrency())
  const [closingDay, setClosingDay] = useState(card?.closingDay ?? 0)
  const [dueDay, setDueDay] = useState(card?.dueDay ?? 0)
  const [closing, setClosing] = useState(card?.currentClosingDate ?? '')
  const [due, setDue] = useState(card?.currentDueDate ?? '')
  const [sure, setSure] = useState(false)
  const missing = !name.trim() ? 'el nombre' : !closingDay ? 'cuándo cierra' : !dueDay ? 'cuándo vence' : null
  const save = useSave(() => {
    const data = { name: name.trim(), currency, closingDay, dueDay, currentClosingDate: closing || null, currentDueDate: due || null }
    return card ? updateCard(card.id, data) : createCard(data)
  }, 'Tarjeta guardada', { onDone: onClose })
  const remove = useSave(() => deleteCard(card!.id), 'Tarjeta borrada', { onDone: onClose })
  const days = (value: number, onChange: (day: number) => void) => (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {!value && <option value={0}>día</option>}
      {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
    </select>
  )
  return (
    <Sheet
      title={card ? 'Cambiar tarjeta' : 'Agregar tarjeta'}
      onClose={onClose}
      onSubmit={() => save.mutate(undefined)}
      submit={missing ? `Falta ${missing}` : 'Guardar tarjeta'}
      busy={save.isPending || remove.isPending}
      disabled={missing !== null}
      error={save.error ?? remove.error}
      onDelete={card ? () => (sure ? remove.mutate(undefined) : setSure(true)) : undefined}
      deleteLabel={sure ? 'Sí, borrar la tarjeta' : 'Borrar tarjeta'}
      effect={card && <p className="soft">Las compras ya cargadas mantienen su vencimiento.</p>}
    >
      <div className="sentence">
        <label>Se llama <input type="text" autoFocus={!card} autoComplete="off" maxLength={100} placeholder="Visa del banco…" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>en <select value={currency} onChange={(e) => setCurrency(e.target.value)}>{[...new Set(['ARS', 'USD', currency])].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Cierra el {days(closingDay, setClosingDay)}</label>
        <label>y vence el {days(dueDay, setDueDay)}</label>
      </div>
      <details open={!!(closing || due)}>
        <summary className="link soft cursor-pointer">Este resumen cierra o vence otro día</summary>
        <div className="sentence mt-2">
          <DateField label="Este cierra el" value={closing} onChange={setClosing} />
          <DateField label="y vence el" value={due} onChange={setDue} />
        </div>
      </details>
    </Sheet>
  )
}
