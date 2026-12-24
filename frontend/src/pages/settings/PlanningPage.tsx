import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getPlanningSettings, getSummary, updatePlanningSettings, type PlanningSettingsDto } from '@/api/finance'
import { Loading } from '@/components/finance/Lines'
import { Button } from '@/components/ui/button'
import { useSave } from '@/hooks/useSave'
import { dayName, errorMessage } from '@/lib/format'

export default function PlanningPage() {
  const { data, isError, refetch } = useQuery({ queryKey: ['planning', 'settings'], queryFn: getPlanningSettings })
  return data ? <Form key={JSON.stringify(data)} settings={data} /> : <Loading failed={isError} retry={() => void refetch()} />
}

function Form({ settings }: { settings: PlanningSettingsDto }) {
  const [day, setDay] = useState(settings.paydayDay)
  const [next, setNext] = useState(settings.nextPayday ?? '')
  const [percent, setPercent] = useState(String(settings.savingsPercent))
  const [invest, setInvest] = useState(String(settings.investPercent))
  const { data: summary } = useQuery({ queryKey: ['planning', 'summary'], queryFn: getSummary })
  const number = (text: string) => Number(text.replace(',', '.'))
  const valid = [percent, invest].every((p) => p.trim() !== '' && number(p) >= 0 && number(p) <= 100)
  const save = useSave(() => updatePlanningSettings({ paydayDay: day, nextPayday: next || null, savingsPercent: number(percent), investPercent: number(invest) }), 'Ajustes guardados')
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); if (valid) save.mutate(undefined) }}>
      <h2 className="text-2xl font-bold">Cobro y ahorro</h2>
      <div className="sentence">
        <label>Cobro el día <select value={day} onChange={(e) => setDay(Number(e.target.value))}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
        <label>y ahorro el <input type="text" inputMode="decimal" className="!w-20" value={percent} onChange={(e) => setPercent(e.target.value)} /> %</label>
        <span>de todo lo que entra.</span>
        <label>De ese ahorro, el <input type="text" inputMode="decimal" className="!w-20" value={invest} onChange={(e) => setInvest(e.target.value)} /> %</label>
        <span>es para invertir.</span>
      </div>
      <p className="soft">El nuevo porcentaje vale para todo este período. Los anteriores quedan como estaban.</p>
      <div className="space-y-2">
        <div className="sentence !text-xl">
          <label>Si el próximo sueldo llega otro día, es el <input type="date" value={next} onChange={(e) => setNext(e.target.value)} /></label>
          {next && <button type="button" className="link" onClick={() => setNext('')}>Usar el día de siempre</button>}
        </div>
        {summary && <p className="soft">Hoy Saldo espera tu sueldo el {dayName(summary.payday)}.</p>}
      </div>
      {!valid && <p role="alert" className="bad">Los porcentajes van de 0 a 100.</p>}
      {save.error && <p role="alert" className="bad">{errorMessage(save.error)}</p>}
      <Button type="submit" size="lg" className="h-12 px-8 text-lg font-bold" disabled={!valid || save.isPending}>Guardar ajustes</Button>
    </form>
  )
}
