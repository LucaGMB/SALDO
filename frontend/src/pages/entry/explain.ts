import type { ExpenseDto } from '@/api/finance'
import { dayName, joinNames, money } from '@/lib/format'

/** What saving the expense does, in short sentences. The next salary is only named when it changes. */
export function explainExpense(e: ExpenseDto, nextDue: number, nextDueBefore?: number): string[] {
  const m = (n: number) => money(n, e.currency)
  const sentences: string[] = []
  const debtors = e.participants.filter((p) => p.owesMe && p.amount > 0)

  if (e.paidByName) {
    const iOwe = e.myShare + debtors.reduce((sum, p) => sum + p.amount, 0)
    sentences.push(`Pagó ${e.paidByName}. Le debés ${m(iOwe)}.`)
  } else if (e.cardId) {
    const pending = e.installments.filter((i) => !i.paid)
    if (e.installmentCount > 1) {
      sentences.push(`Compra de ${m(e.totalAmount)} en ${e.installmentCount} cuotas de ${m(e.installments[0].amount)}.`)
      if (pending[0]) sentences.push(`${e.paidInstallments ? 'La próxima' : 'La primera'} vence el ${dayName(pending[0].dueDate)}.`)
    } else if (pending[0]) {
      sentences.push(`Entran ${m(e.totalAmount)} en el resumen que vence el ${dayName(pending[0].dueDate)}.`)
    }
    if (nextDue !== nextDueBefore) sentences.push(`Del próximo sueldo quedan comprometidos ${money(nextDue)}.`)
  } else {
    sentences.push(`Salen ${m(e.totalAmount)} de ${e.methodName}.`)
  }

  if (e.participants.length > 0) sentences.push(`Tu parte es ${m(e.myShare)}.`)
  if (debtors.length > 1 && debtors.every((p) => p.amount === debtors[0].amount)) {
    sentences.push(`${joinNames(debtors.map((p) => p.name))} te deben ${m(debtors[0].amount)} cada uno.`)
  } else {
    for (const p of debtors) sentences.push(`${p.name} te debe ${m(p.amount)}.`)
  }
  return sentences
}
