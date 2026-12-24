import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getPortfolioSummary } from '@/api/investments'
import { listReceived } from '@/api/invitations'
import { getSavings, getSummary, listInstallmentPurchases, type DueDto, type SummaryDto } from '@/api/finance'
import { Group, Line, Loading } from '@/components/finance/Lines'
import { ActivityLine } from '@/pages/movements/ActivityLine'
import { useEntry } from '@/store/entryStore'
import { Button } from '@/components/ui/button'
import { dayName, money } from '@/lib/format'

/** An amount in another currency says so instead of joining the total. */
const apart = (currency: string, main: string) => (currency === main ? '' : ' (aparte, en otra moneda)')

export default function DashboardPage() {
  const { data: s, isError, refetch } = useQuery({ queryKey: ['planning', 'summary'], queryFn: getSummary })
  if (!s) return <Loading failed={isError} retry={() => void refetch()} />
  return s.accounts.length === 0 ? <Welcome /> : <Home s={s} />
}

function Home({ s }: { s: SummaryDto }) {
  const openEntry = useEntry((e) => e.open)
  const { data: purchases = [] } = useQuery({ queryKey: ['installments'], queryFn: listInstallmentPurchases })
  const { data: savings } = useQuery({ queryKey: ['planning', 'savings'], queryFn: getSavings })
  const { data: portfolio } = useQuery({ queryKey: ['portfolio-summary'], queryFn: getPortfolioSummary })
  const { data: invitations } = useQuery({ queryKey: ['invitations', 'received'], queryFn: () => listReceived() })
  const m = (n: number) => money(n, s.currency)
  const everyday = s.accounts.filter((a) => !a.savings)
  const pendingInvitations = invitations?.content.filter((i) => i.status === 'PENDIENTE').length ?? 0

  const month = s.today.slice(0, 7)
  const thisMonth = purchases.filter((p) => p.currency === s.currency)
    .flatMap((p) => p.installments.filter((i) => i.dueDate.startsWith(month)))
    .reduce((sum, i) => sum + i.amount, 0)
  const unfinished = purchases.filter((p) => p.paidInstallments < p.installmentCount)
  const free = m(s.free)
  // The figure is the biggest thing on screen, however many digits it has.
  const fit = Math.max(free.length, 6)
  const freeUntil = s.salaryLate ? 'Libre hasta que cobres' : `Libre hasta el ${dayName(s.payday)}`

  return (
    <div className="grid items-start gap-y-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-x-20">
      <section className="sum lg:sticky lg:top-24">
        {s.salaryLate && (
          <p className="mb-2 flex flex-wrap items-center gap-x-4 bg-card p-3">
            Tu sueldo se esperaba el {dayName(s.payday)}.
            <button type="button" className="link" onClick={() => openEntry({ kind: 'income', salary: true })}>Ya cobré</button>
            <Link className="link" to="/app/settings/planning">Cambiar la fecha</Link>
          </p>
        )}
        {pendingInvitations > 0 && <Link className="link" to="/app/invitations">Tenés {pendingInvitations === 1 ? 'una invitación' : `${pendingInvitations} invitaciones`} para responder</Link>}

        <Group title="Tenés en tus cuentas" amount={m(s.available)}>
          {everyday.map((a) => <Line key={a.id} name={a.name + apart(a.currency, s.currency)} amount={money(a.currentBalance, a.currency)} to="/app/accounts" />)}
        </Group>
        <Group title={s.salaryLate ? 'Vence hasta hoy' : 'Vence antes de cobrar'} amount={m(-s.dueTotal)}>
          {s.due.length === 0 && <Line name="Nada por ahora" />}
          {s.due.map((d) => <DueLine key={`${d.kind}${d.id}${d.date}`} due={d} main={s.currency} />)}
        </Group>
        <Group title={`Ahorro, ${s.savings.percent}% de lo que entró`} amount={m(-s.savings.total)}>
          {s.savings.before > 0 && <Line name="De meses anteriores" amount={m(s.savings.before)} to="/app/savings" />}
          {s.savings.incomes.map((i) => <Line key={i.id} name={i.name} detail={`Entraron ${m(i.amount)} el ${dayName(i.date)}`} amount={m(i.saved)} />)}
          {s.savings.adjustments !== 0 && <Line name="Lo que cambiaste a mano" amount={m(s.savings.adjustments)} to="/app/savings" />}
          {s.savings.moved > 0 && <Line name="Ya pasaste a tus ahorros" amount={m(-s.savings.moved)} to="/app/savings" />}
          <Line name="Cambiar cuánto ahorrás" to="/app/settings/planning" />
        </Group>
        <div className="total" style={{ '--fit': `${152 / fit}vw`, '--fit-wide': `${66 / fit}vw` } as React.CSSProperties}>
          <h1>{freeUntil}</h1>
          <strong className={s.free < 0 ? 'bad' : undefined}>{free}</strong>
        </div>
        {s.free < 0 && <p className="mt-2 text-right">Lo que vence y lo que apartaste superan lo que tenés.</p>}
        <div className="mt-3">
          <Group title={<span>Ya comprometido del próximo sueldo</span>} amount={m(s.nextDueTotal)}>
            {s.nextDue.length === 0 && <Line name="Nada por ahora" />}
            {s.nextDue.map((d) => <DueLine key={`${d.kind}${d.id}${d.date}`} due={d} main={s.currency} />)}
          </Group>
        </div>
      </section>

      <section>
        <h2 className="border-b-4 border-border pb-2 text-xl font-bold">Todo lo demás</h2>
        <Group title="Gastaste este mes" amount={m(s.spentThisMonth)}>
          {s.spentByCategory.map((c) => <Line key={c.name} name={c.name} amount={m(c.amount)} />)}
          {s.spentInOtherCurrencies.map((c) => <Line key={c.name} name={`En ${c.name}`} detail="Aparte, sin convertir" amount={money(c.amount, c.name)} />)}
          <Line name="Ver los movimientos" to="/app/movements" />
        </Group>
        <Group title="Lo que más usaste para pagar" amount={s.spentByMethod[0]?.name ?? 'Nada todavía'}>
          {s.spentByMethod.map((x) => <Line key={x.name} name={x.name} amount={m(x.amount)} />)}
        </Group>
        <Group title="Cuotas de este mes" amount={m(thisMonth)}>
          {unfinished.map((p) => (
            <Line
              key={p.id}
              name={p.description}
              detail={<>Compra de {money(p.totalAmount, p.currency)}<br />Pagaste {p.paidInstallments} de {p.installmentCount}, faltan {money(p.remainingAmount, p.currency)}</>}
              amount={money(p.installments.find((i) => !i.paid)?.amount ?? 0, p.currency)}
              onClick={() => openEntry({ kind: 'expense', expenseId: p.id })}
            />
          ))}
          <Line name="Tarjetas, cuotas y gastos fijos" to="/app/cards" />
        </Group>
        <Group title="Te deben" amount={m(s.owedToMeTotal)}>
          {s.owedToMe.map((d) => (
            <Line key={d.debtId} name={d.name} detail={d.pending < d.original ? `${d.description}. Ya te devolvió ${money(d.original - d.pending, d.currency)} de ${money(d.original, d.currency)}` : d.description} amount={money(d.pending, d.currency)} to="/app/debts" />
          ))}
          {s.owedToMe.length === 0 ? <Line name="Nadie te debe nada" /> : <Line name={<span className="soft">Se suma a tu libre recién cuando te lo devuelven</span>} />}
        </Group>
        <Group title="Debés" amount={m(s.iOweTotal)}>
          {s.iOwe.map((d) => (
            <Line key={d.debtId} name={d.name} detail={`${d.description}. ${d.dueDate ? `Vence el ${dayName(d.dueDate)}` : 'Sin fecha: ya está restado de tu libre'}`} amount={money(d.pending, d.currency)} to="/app/debts" />
          ))}
          {s.iOwe.length === 0 && <Line name="No le debés a nadie" />}
        </Group>
        {savings && (
          <Group title="Tus ahorros" amount={money(savings.total, savings.currency)}>
            {savings.goals.map((g) => <Line key={g.id} name={g.name} detail={`Te proponés ${money(g.target, savings.currency)}`} amount={money(g.saved, savings.currency)} to="/app/savings" />)}
            <Line name={savings.goals.length ? 'Ver ahorros y objetivos' : 'Poné un objetivo'} to="/app/savings" />
          </Group>
        )}
        {portfolio && portfolio.holdings.length > 0 && (
          <Group title="Tus inversiones" amount={money(portfolio.totalValueUsd, 'USD')}>
            {portfolio.sectors.map((x) => <Line key={x.id} name={x.name} to="/app/investments" />)}
          </Group>
        )}
        <Group title="Último movimiento" amount={s.recent[0]?.description ?? 'Nada todavía'}>
          {s.recent.map((a) => <ActivityLine key={a.kind + a.id} item={a} />)}
          <Line name="Ver todos" to="/app/movements" />
        </Group>
      </section>
    </div>
  )
}

function DueLine({ due, main }: { due: DueDto; main: string }) {
  return (
    <Line
      name={due.name + apart(due.currency, main)}
      detail={due.date ? dayName(due.date) : 'Sin fecha'}
      amount={money(due.amount, due.currency)}
      to={due.kind === 'DEBT' ? '/app/debts' : '/app/cards'}
    />
  )
}

function Welcome() {
  return (
    <div className="page space-y-6">
      <h1>Empecemos por lo que tenés hoy</h1>
      <ol className="list-decimal space-y-4 pl-6 text-lg">
        <li>Agregá tus cuentas con el saldo que ves ahora: banco, billetera, efectivo.</li>
        <li>Decí qué día cobrás y qué parte querés ahorrar.</li>
        <li>Cargá lo que ya sabés que vence: tarjeta, cuotas y gastos fijos.</li>
      </ol>
      <p>Con eso, acá vas a ver cuánto te queda libre hasta cobrar.</p>
      <div className="flex flex-wrap items-center gap-6">
        <Button asChild size="lg" className="h-12 text-lg font-bold"><Link to="/app/accounts">Agregar mis cuentas</Link></Button>
        <Link className="link" to="/app/settings/planning">Elegir día de cobro y ahorro</Link>
      </div>
    </div>
  )
}
