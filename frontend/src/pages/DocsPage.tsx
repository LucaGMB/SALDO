const RULES: [string, string[]][] = [
  ['Libre hasta cobrar', [
    'Es lo que tenés hoy en tus cuentas de todos los días, menos lo que vence antes de tu próximo sueldo, menos lo que apartaste para ahorrar.',
    'Lo que vence desde ese día en adelante no se resta. Se muestra abajo, como ya comprometido del próximo sueldo.',
  ]],
  ['Tu sueldo', [
    'Cuando anotás el sueldo empieza un período nuevo. Si llega unos días antes o después no pasa nada.',
    'Cualquier otro ingreso se suma el día que entra y no cambia la fecha en que esperás cobrar.',
  ]],
  ['Ahorro', [
    'De cada ingreso se aparta el porcentaje que elegiste. Lo que apartaste se acumula de un mes a otro.',
    'Si pasás plata a una cuenta para ahorrar, eso ya cuenta como ahorro y no se aparta dos veces.',
    'Que te devuelvan plata o pasarla entre tus cuentas no es un ingreso, así que no aparta nada.',
  ]],
  ['Tarjeta y cuotas', [
    'Una compra con tarjeta no baja tu saldo ese día. Cada cuota cuenta en el mes en que vence su resumen.',
    'Cuando pagás el resumen sale la plata de la cuenta, pero no es un gasto nuevo.',
    'Si la división no da justo, la última cuota se lleva los centavos.',
  ]],
  ['Gastos compartidos', [
    'Tu gasto es solo tu parte, aunque hayas pagado todo.',
    'Lo que te deben no suma a tu libre hasta que te lo devuelven. Podés anotar devoluciones de a partes.',
    'Si pagó otra persona, tu parte se resta de tu libre desde ese momento.',
  ]],
  ['Otras monedas', ['Los totales van en tu moneda principal. Lo que tenés en otra se muestra aparte y nunca se convierte solo.']],
  ['Si algo no coincide', ['Entrá a la cuenta y escribí el saldo que muestra tu banco. Se corrige sin inventar un gasto ni un ingreso.']],
  ['Qué no hace', ['Saldo no puede transferir, pagar, comprar ni vender. Cuando marcás algo como pagado, solo lo anota.']],
]

export default function DocsPage() {
  return (
    <div className="page px-4 py-8">
      <h1>Cómo hace la cuenta</h1>
      {RULES.map(([title, texts]) => (
        <section key={title}>
          <h2>{title}</h2>
          {texts.map((text) => <p key={text} className="mt-3 max-w-prose">{text}</p>)}
        </section>
      ))}
    </div>
  )
}
