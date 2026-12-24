import { describe, expect, test } from 'vitest'
import type { ExpenseDto } from '@/api/finance'
import { amountText, money, parseAmount } from '@/lib/format'
import { explainExpense } from '@/pages/entry/explain'

describe('amounts', () => {
  test.each([
    ['30.000', 30000],
    ['30000', 30000],
    ['1.234.567,89', 1234567.89],
    ['1500.50', 1500.5],
    ['1,500', 1500],
    ['12,5', 12.5],
    ['$ 9.350,50', 9350.5],
    ['', 0],
    ['abc', 0],
  ])('reads %j as %d', (text, amount) => expect(parseAmount(text)).toBe(amount))

  test('a filled field reads back the same amount', () => {
    for (const amount of [0.05, 9350.5, 30000, 1234567.89]) expect(parseAmount(amountText(amount))).toBe(amount)
  })

  test('shows cents only when there are any', () => {
    expect(money(583449.5, 'ARS')).toBe('$583.449,50')
    expect(money(-62000, 'ARS')).toBe('−$62.000')
    expect(money(300, 'USD')).toBe('US$300')
  })
})

describe('explainExpense', () => {
  const dinner = {
    currency: 'ARS', totalAmount: 30000, myShare: 10000, methodName: 'Banco', paidByName: null, cardId: null,
    installmentCount: 1, paidInstallments: 0, installments: [],
    participants: [{ name: 'Ana', amount: 10000, owesMe: true }, { name: 'Beto', amount: 10000, owesMe: true }],
  } as unknown as ExpenseDto

  test('says what leaves the account, my share and who owes me', () => {
    expect(explainExpense(dinner, 0)).toEqual(['Salen $30.000 de Banco.', 'Tu parte es $10.000.', 'Ana y Beto te deben $10.000 cada uno.'])
  })

  test('when someone else paid, I owe my share and what others give back through me', () => {
    const paidByAna = { ...dinner, paidByName: 'Ana', participants: [{ name: 'Ana', amount: 10000, owesMe: false }, { name: 'Beto', amount: 10000, owesMe: true }] } as unknown as ExpenseDto
    expect(explainExpense(paidByAna, 0)[0]).toBe('Pagó Ana. Le debés $20.000.')
  })

  test('names the next salary only when it changes', () => {
    const card = { ...dinner, cardId: 1, participants: [], installments: [{ paid: false, amount: 30000, dueDate: '2030-02-10' }] } as unknown as ExpenseDto
    expect(explainExpense(card, 5, 5).join()).not.toContain('próximo sueldo')
    expect(explainExpense(card, 30005, 5).join()).toContain('próximo sueldo quedan comprometidos $30.005')
  })
})
