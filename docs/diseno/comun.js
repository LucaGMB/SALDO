// Datos ficticios y cálculos que comparten las dos propuestas. Solo para elegir el diseño.
const HOY = 'Lunes 18 de mayo'
const COBRO = '5 de junio'
const DIAS_AL_COBRO = 18

const estado = {
  cuentas: [
    { nombre: 'Banco', saldo: 412000 },
    { nombre: 'Mercado Pago', saldo: 168500 },
    { nombre: 'Efectivo', saldo: 34500 },
  ],
  ingresos: [
    { nombre: 'Sueldo', monto: 900000 },
    { nombre: 'Trabajo extra', monto: 50000 },
  ],
  ahorroPorcentaje: 30,
  // dia: días desde hoy. Lo que no tiene fecha se resta desde hoy.
  vencimientos: [
    { nombre: 'Tu parte del asado, a Caro', fecha: 'Sin fecha', dia: 0, monto: 12000 },
    { nombre: 'Internet', fecha: '20 de mayo', dia: 2, monto: 28000 },
    { nombre: 'Resumen de la tarjeta', fecha: '22 de mayo', dia: 4, monto: 94000 },
    { nombre: 'Gimnasio', fecha: '1 de junio', dia: 14, monto: 22000 },
  ],
  proximoSueldo: 118000,
  cuotas: [
    { nombre: 'Televisor', total: 120000, cantidad: 12, pagadas: 2 },
    { nombre: 'Zapatillas', total: 72000, cantidad: 3, pagadas: 1 },
  ],
  categorias: { Casa: 210000, Comida: 128000, Salidas: 52000, Transporte: 46000, Compras: 34000, Otros: 16000 },
  medios: { Banco: 230000, 'Mercado Pago': 126000, Tarjeta: 94000, Efectivo: 24000, 'Pagó otra persona': 12000 },
  meDeben: [
    { nombre: 'Ana', monto: 6000, detalle: 'Cena. Ya te devolvió $4.000 de $10.000' },
    { nombre: 'Beto', monto: 10000, detalle: 'Cena' },
  ],
  debo: [{ nombre: 'Caro', monto: 12000, detalle: 'Asado. Pagó Caro' }],
  movimientos: [
    { nombre: 'Panadería', detalle: 'Hoy, en efectivo', monto: -1000 },
    { nombre: 'Ana te devolvió', detalle: '16 de mayo, por la cena', monto: 4000 },
    { nombre: 'Trabajo extra', detalle: '15 de mayo, $15.000 van al ahorro', monto: 50000 },
    { nombre: 'Cena con Ana y Beto', detalle: '14 de mayo, tu parte fue $10.000', monto: -30000 },
  ],
}

const sumar = (lista, campo = 'monto') => lista.reduce((t, x) => t + x[campo], 0)
const pesos = (n) => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('es-AR', { maximumFractionDigits: 2 })
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const unir = (nombres) => new Intl.ListFormat('es-AR').format(nombres)

function cuentaLibre(e = estado) {
  const hay = sumar(e.cuentas, 'saldo')
  const vence = sumar(e.vencimientos)
  const entro = sumar(e.ingresos)
  const ahorro = (entro * e.ahorroPorcentaje) / 100
  return { hay, vence, entro, ahorro, libre: hay - vence - ahorro }
}

function leerGasto(form) {
  const d = new FormData(form)
  const total = Number(String(d.get('monto')).replace(/[^\d,]/g, '').replace(',', '.')) || 0
  const compartido = d.get('compartido') === 'si'
  const pago = compartido ? d.get('pago') : 'yo'
  const gente = compartido ? [...new Set([...d.getAll('gente'), ...(pago === 'yo' ? [] : [pago])])] : []
  const parte = Math.floor((total * 100) / (gente.length + 1)) / 100
  const medio = d.get('medio')
  return {
    total, compartido, pago, gente, parte, medio,
    miParte: Math.round((total - parte * gente.length) * 100) / 100,
    nombre: String(d.get('desc')).trim(),
    categoria: d.get('categoria'),
    cuotas: pago === 'yo' && medio === 'Tarjeta' ? Number(d.get('cuotas')) : 1,
  }
}

// Qué cambia si se guarda el gasto, en frases cortas y con el libre antes y después.
function explicarGasto(g) {
  const antes = cuentaLibre().libre
  if (!g.total) return { antes, despues: antes, frases: [] }
  const frases = []
  let despues = antes
  if (g.pago !== 'yo') {
    despues -= g.miParte
    frases.push(`Pagó ${g.pago}. Le debés ${pesos(g.miParte)}.`)
  } else if (g.medio === 'Tarjeta') {
    const cuota = Math.floor((g.total * 100) / g.cuotas) / 100
    frases.push(g.cuotas > 1
      ? `Compra de ${pesos(g.total)} en ${g.cuotas} cuotas de ${pesos(cuota)}.`
      : `Entran ${pesos(g.total)} en el resumen del 10 de junio.`)
    frases.push(`Del próximo sueldo quedan comprometidos ${pesos(estado.proximoSueldo + cuota)}.`)
  } else {
    despues -= g.total
    frases.push(`Salen ${pesos(g.total)} de ${g.medio}.`)
  }
  if (g.gente.length) {
    frases.push(`Tu parte es ${pesos(g.miParte)}.`)
    if (g.pago === 'yo') frases.push(g.gente.length > 1
      ? `${unir(g.gente)} te deben ${pesos(g.parte)} cada uno.`
      : `${g.gente[0]} te debe ${pesos(g.parte)}.`)
  }
  return { antes, despues, frases }
}

function guardarGasto(g) {
  if (g.pago !== 'yo') {
    estado.debo.push({ nombre: g.pago, monto: g.miParte, detalle: g.nombre })
    estado.vencimientos.unshift({ nombre: `${g.nombre}, a ${g.pago}`, fecha: 'Sin fecha', dia: 0, monto: g.miParte })
  } else if (g.medio === 'Tarjeta') {
    estado.proximoSueldo += Math.floor((g.total * 100) / g.cuotas) / 100
    if (g.cuotas > 1) estado.cuotas.unshift({ nombre: g.nombre, total: g.total, cantidad: g.cuotas, pagadas: 0 })
  } else {
    estado.cuentas.find((c) => c.nombre === g.medio).saldo -= g.total
  }
  if (g.pago === 'yo') for (const nombre of g.gente) estado.meDeben.push({ nombre, monto: g.parte, detalle: g.nombre })
  if (g.pago !== 'yo' || g.medio !== 'Tarjeta') {
    const medio = g.pago === 'yo' ? g.medio : 'Pagó otra persona'
    estado.categorias[g.categoria] += g.miParte
    estado.medios[medio] += g.miParte
  }
  estado.movimientos.unshift({
    nombre: g.nombre,
    detalle: g.pago === 'yo' ? `Hoy, con ${g.medio}${g.gente.length ? `, tu parte fue ${pesos(g.miParte)}` : ''}` : `Hoy, pagó ${g.pago}`,
    monto: g.pago === 'yo' ? -g.total : 0,
  })
}

const EJEMPLOS = {
  cena: { monto: '30.000', desc: 'Cena', categoria: 'Salidas', medio: 'Mercado Pago', compartido: true, gente: ['Ana', 'Beto'], pago: 'yo' },
  televisor: { monto: '120.000', desc: 'Televisor', categoria: 'Compras', medio: 'Tarjeta', cuotas: '12' },
  ana: { monto: '30.000', desc: 'Cena', categoria: 'Salidas', medio: 'Efectivo', compartido: true, gente: ['Ana', 'Beto'], pago: 'Ana' },
}

function conectar({ dibujar, mostrarEfecto }) {
  const dialogo = document.querySelector('dialog')
  const form = dialogo.querySelector('form')
  const aviso = document.querySelector('[data-aviso]')
  const avisar = (texto) => {
    // Dentro del diálogo abierto, porque un modal tapa todo lo que queda afuera.
    ;(dialogo.open ? dialogo : document.body).append(aviso)
    aviso.textContent = texto
    aviso.dataset.visible = 'si'
    clearTimeout(avisar.reloj)
    avisar.reloj = setTimeout(() => delete aviso.dataset.visible, 3500)
  }
  const actualizar = () => {
    const g = leerGasto(form)
    const ver = { compartido: g.compartido, 'yo-pago': g.pago === 'yo', tarjeta: g.pago === 'yo' && g.medio === 'Tarjeta' }
    form.querySelectorAll('[data-si]').forEach((n) => { n.hidden = !ver[n.dataset.si] })
    mostrarEfecto(explicarGasto(g), g)
  }
  form.addEventListener('input', actualizar)
  form.elements.monto.addEventListener('blur', (ev) => {
    const { total } = leerGasto(form)
    if (total) ev.target.value = total.toLocaleString('es-AR', { maximumFractionDigits: 2 })
  })
  form.addEventListener('submit', (ev) => {
    ev.preventDefault()
    const g = leerGasto(form)
    if (!g.total) { avisar('Escribí cuánto fue.'); form.elements.monto.focus(); return }
    if (!g.nombre) { avisar('Escribí en qué fue.'); form.elements.desc.focus(); return }
    if (g.compartido && !g.gente.length) { avisar('Elegí con quién lo compartiste.'); return }
    guardarGasto(g)
    dialogo.close()
    dibujar()
    avisar('Gasto guardado')
  })
  document.addEventListener('click', (ev) => {
    const boton = ev.target.closest('button')
    if (!boton) return
    if ('cargar' in boton.dataset) { form.reset(); actualizar(); dialogo.showModal(); form.elements.monto.focus() }
    if ('cerrar' in boton.dataset) dialogo.close()
    if ('pendiente' in boton.dataset) avisar('Esta pantalla se diseña cuando elijas una propuesta')
    if (boton.dataset.ejemplo) {
      const ej = EJEMPLOS[boton.dataset.ejemplo]
      form.reset()
      for (const n of form.elements) {
        const v = ej[n.name]
        if (v === undefined) continue
        if (n.name === 'compartido') { if (n.type === 'checkbox') n.checked = v; else n.value = v ? 'si' : 'no' }
        else if (n.type === 'checkbox') n.checked = v.includes(n.value)
        else if (n.type === 'radio') n.checked = n.value === v
        else n.value = v
      }
      actualizar()
    }
  })
  dibujar()
}
