import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

const EXAMPLE = [
  ['Tenés en tus cuentas', '$615.000'],
  ['Vence antes de cobrar', '−$156.000'],
  ['Ahorro, 30% de lo que entró', '−$285.000'],
]

export default function LandingPage() {
  return (
    <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-10 lg:grid-cols-2 lg:py-24">
      <div className="space-y-6">
        <h1 className="text-5xl font-bold leading-none lg:text-7xl">Cuánto te queda libre hasta cobrar</h1>
        <p className="max-w-prose text-xl">
          Tus cuentas, tus cuotas y lo que compartís con otros, en una sola cuenta que se entiende.
        </p>
        <div className="flex flex-wrap items-center gap-6">
          <Button asChild size="lg" className="h-12 px-8 text-lg font-bold"><Link to="/login">Entrar</Link></Button>
          <Link className="link" to="/docs">Cómo hace la cuenta</Link>
        </div>
        <p className="soft">Saldo anota y calcula. No puede mover tu plata.</p>
      </div>
      <figure className="sum">
        {EXAMPLE.map(([name, amount]) => <div key={name} className="line text-xl"><span>{name}</span><b className="text-3xl">{amount}</b></div>)}
        <div className="total"><p className="text-xl font-bold">Libre hasta el 5 de junio</p><strong style={{ '--fit': '19vw', '--fit-wide': '9vw' } as React.CSSProperties}>$174.000</strong></div>
        <figcaption className="soft mt-3">Ejemplo con datos inventados</figcaption>
      </figure>
    </div>
  )
}
