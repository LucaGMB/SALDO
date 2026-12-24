import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface LineProps {
  name: ReactNode
  detail?: ReactNode
  amount?: ReactNode
  tone?: 'in' | 'bad'
  to?: string
  onClick?: () => void
}

/** One item with its amount. Opens something when it has a destination. */
export function Line({ name, detail, amount, tone, to, onClick }: LineProps) {
  const content = (
    <>
      <span>
        {name}
        {detail && <small>{detail}</small>}
      </span>
      {amount !== undefined && <b className={tone}>{amount}</b>}
    </>
  )
  return (
    <li>
      {to ? <Link className="line" to={to}>{content}</Link>
        : onClick ? <button type="button" className="line" onClick={onClick}>{content}</button>
          : <div className="line">{content}</div>}
    </li>
  )
}

/** A total that opens to show what it is made of. */
export function Group({ title, amount, tone, open, children }: { title: ReactNode; amount: ReactNode; tone?: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="group-box" open={open}>
      <summary>
        <span>{title}</span>
        <b className={tone}>{amount}</b>
      </summary>
      <ul>{children}</ul>
    </details>
  )
}

export function Loading({ failed, retry }: { failed: boolean; retry: () => void }) {
  return failed ? (
    <div className="page space-y-3" role="alert">
      <p>No se pudieron traer tus datos.</p>
      <button type="button" className="link" onClick={retry}>Probar de nuevo</button>
    </div>
  ) : (
    <p className="page soft" role="status">Cargando…</p>
  )
}
