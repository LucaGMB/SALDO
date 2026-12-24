// Fills an empty Saldo with an invented person, through the same API the app uses.
export const DEMO = { email: 'demo@example.com', password: 'demo-saldo-local', displayName: 'Demo Saldo', preferredCurrency: 'ARS' }

const base = process.env.SALDO_API_URL ?? 'http://127.0.0.1:8089'
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(base)) throw new Error('The demo data only goes to this computer')
let token
async function call(method, path, body) {
  const response = await fetch(`${base}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text}`)
  return text ? JSON.parse(text) : undefined
}
const post = (path, body) => call('POST', path, body)

if ((await call('GET', '/auth/status')).hasUsers) {
  console.log('The demo already has data')
  process.exit(0)
}
token = (await post('/auth/register', DEMO)).accessToken

const now = new Date()
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const inDays = (n) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n))
const today = inDays(0)
// The salary came in on the last 5th.
const payday = new Date(now.getFullYear(), now.getMonth() - (now.getDate() < 5 ? 1 : 0), 5)
const nextPayday = new Date(payday.getFullYear(), payday.getMonth() + 1, 5)
const day = (n) => iso(new Date(Math.min(now, new Date(payday.getFullYear(), payday.getMonth(), payday.getDate() + n))))
const beforePayday = iso(new Date(Math.max(now, new Date(nextPayday.getFullYear(), nextPayday.getMonth(), nextPayday.getDate() - 4))))

await call('PUT', '/planning/settings', { paydayDay: 5, nextPayday: null, savingsPercent: 30, investPercent: 20 })

const account = async (name, type, currency, initialBalance, savings = false) =>
  (await post('/accounts', { name, type, currency, initialBalance, savings, includeInNetWorth: true })).id
const bank = await account('Banco', 'BANK', 'ARS', 180000)
const wallet = await account('Billetera', 'DIGITAL_WALLET', 'ARS', 145000)
const cash = await account('Efectivo', 'CASH', 'ARS', 40000)
const reserve = await account('Reserva', 'BANK', 'ARS', 250000, true)
await account('Dólares guardados', 'CASH', 'USD', 300, true)

const category = Object.fromEntries((await call('GET', '/categories')).map((c) => [c.name, c.id]))
const pick = (...words) => Object.entries(category).find(([name]) => words.some((w) => name.toLowerCase().includes(w)))?.[1] ?? null
const food = pick('aliment', 'comida', 'super')
const home = pick('vivienda', 'casa', 'hogar', 'servicio')
const fun = pick('ocio', 'salida', 'entreten', 'restaur')
const transport = pick('transporte')
const shopping = pick('ropa') ?? fun

const contact = async (firstName) => (await post('/contacts', { firstName, lastName: null, nickname: null, email: null, phone: null, notes: null, autoAcceptDebts: false })).id
const [ana, beto, caro] = [await contact('Ana'), await contact('Beto'), await contact('Caro')]
const card = (await post('/cards', { name: 'Tarjeta', currency: 'ARS', closingDay: 22, dueDay: 10 })).id

const income = (amount, date, description, salary) => post('/movements', { type: 'INCOME', amount, currency: 'ARS', accountId: bank, date, description, salary })
await income(900000, day(0), 'Sueldo', true)
await income(50000, day(12), 'Arreglo de una computadora', false)

const expense = (description, totalAmount, date, categoryId, how, more = {}) => post('/expenses', { description, totalAmount, date, categoryId, ...how, participants: [], allowDuplicate: true, ...more })
const onAccount = (accountId) => ({ accountId })
const onCard = { cardId: card }
const people = (...ids) => ({ participants: ids.map((contactId) => ({ contactId, amount: null, owesMe: true })) })
await expense('Alquiler', 210000, day(1), home, onAccount(bank))
await expense('Supermercado', 68400, day(3), food, onAccount(wallet))
await expense('Carga de la SUBE', 12000, day(5), transport, onAccount(wallet))
await expense('Farmacia', 9350.5, day(8), pick('salud'), onAccount(cash))
const dinner = await expense('Cena con Ana y Beto', 30000, day(14), fun, onAccount(wallet), people(ana, beto))
await expense('Asado', 36000, day(15), food, { paidByContactId: caro }, { participants: [ana, caro].map((contactId) => ({ contactId, amount: null, owesMe: false })) })
await expense('Verdulería', 7800, day(17), food, onAccount(cash))
await expense('Pan', 1000, today, food, onAccount(cash))
await expense('Entradas del recital', 48000, day(6), fun, onCard, people(beto))
await expense('Zapatillas', 72000, inDays(-45), shopping, onCard, { installments: 3, paidInstallments: 1 })
await expense('Televisor', 120000, inDays(-75), home, onCard, { installments: 12, paidInstallments: 2 })

const debts = (await call('GET', '/planning/summary')).owedToMe
const anasDinner = debts.find((d) => d.expenseId === dinner.id && d.contactId === ana)
await post(`/debts/${anasDinner.debtId}/payments`, { amount: 4000, currency: 'ARS', paidAt: day(16), accountId: wallet })

const fixed = (description, amount, nextDue, categoryId, how) => post('/recurring-expenses', { description, amount, nextDue, categoryId, ...how })
await fixed('Internet', 28000, inDays(2), home, onAccount(bank))
await fixed('Gimnasio', 22000, beforePayday, pick('salud', 'deporte') ?? fun, onAccount(wallet))
await fixed('Música', 4200, inDays(3), pick('suscrip') ?? fun, onCard)

await post('/movements', { type: 'TRANSFER', amount: 100000, currency: 'ARS', accountId: bank, destinationAccountId: reserve, date: day(2), description: 'De Banco a Reserva', exchangeRate: 1 })
await post('/planning/goals', { name: 'Fondo para imprevistos', target: 200000 })
await post('/planning/goals', { name: 'Vacaciones', target: 600000 })
console.log(`Demo data ready. Sign in as ${DEMO.email} with the password in demo/seed.mjs`)
