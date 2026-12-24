import api from '@/lib/axios'
import type { AccountDto } from '@/types/api'

export interface ExpenseParticipantDto { contactId: string; name: string; amount: number; owesMe: boolean }
export interface ExpenseInstallmentDto { number: number; amount: number; dueDate: string; paid: boolean }

export interface ExpenseDto {
  id: string
  description: string
  totalAmount: number
  myShare: number
  currency: string
  date: string
  categoryId: string | null
  categoryName: string | null
  accountId: string | null
  cardId: number | null
  paidByContactId: string | null
  paidByName: string | null
  methodName: string
  installmentCount: number
  paidInstallments: number
  remainingAmount: number
  participants: ExpenseParticipantDto[]
  installments: ExpenseInstallmentDto[]
}

export interface ExpenseRequest {
  description: string
  totalAmount: number
  date: string
  categoryId: string | null
  accountId: string | null
  cardId: number | null
  paidByContactId: string | null
  installments: number
  paidInstallments: number | null
  firstDueDate: string | null
  participants: { contactId: string; amount: number | null; owesMe: boolean }[]
  allowDuplicate: boolean
}

export interface ExpensePreviewDto { expense: ExpenseDto; freeBefore: number; freeAfter: number; nextDueAfter: number }

export interface StatementDto {
  cardId: number
  cardName: string
  currency: string
  dueDate: string
  total: number
  items: { expenseId: string; description: string; number: number; count: number; amount: number }[]
}

export interface RecurringExpenseDto {
  id: string
  description: string
  amount: number
  currency: string
  dayOfMonth: number
  nextDue: string
  categoryId: string | null
  categoryName: string | null
  accountId: string | null
  cardId: number | null
  methodName: string
}

export interface RecurringExpenseRequest {
  description: string
  amount: number
  nextDue: string
  categoryId: string | null
  accountId: string | null
  cardId: number | null
}

export interface ActivityDto {
  kind: 'EXPENSE' | 'OLD_EXPENSE' | 'INCOME' | 'TRANSFER' | 'CARD_PAYMENT' | 'DEBT'
  id: string
  date: string
  description: string
  amount: number
  currency: string
  incoming: boolean
  myShare: number
  methodName: string | null
  accountId: string | null
  destinationAccountId: string | null
  destinationName: string | null
  categoryId: string | null
  categoryName: string | null
  installmentCount: number
  paidByName: string | null
  salary: boolean
  debtId: string | null
  paymentId: string | null
  notes: string | null
  exchangeRate: number | null
  createdAt: string
}

export interface DueDto { kind: 'CARD' | 'RECURRING' | 'DEBT'; id: string; name: string; date: string | null; amount: number; currency: string }
export interface SliceDto { name: string; amount: number }

export interface BalanceDto {
  debtId: string
  expenseId: string | null
  contactId: string | null
  name: string
  description: string
  dueDate: string | null
  original: number
  pending: number
  currency: string
}

export interface SummaryDto {
  currency: string
  today: string
  periodStart: string
  payday: string
  salaryLate: boolean
  accounts: AccountDto[]
  available: number
  due: DueDto[]
  dueTotal: number
  savings: {
    percent: number
    incomes: { id: string; name: string; date: string; amount: number; saved: number }[]
    fromIncome: number
    before: number
    adjustments: number
    moved: number
    total: number
  }
  free: number
  nextDue: DueDto[]
  nextDueTotal: number
  spentThisMonth: number
  spentByCategory: SliceDto[]
  spentByMethod: SliceDto[]
  spentInOtherCurrencies: SliceDto[]
  owedToMe: BalanceDto[]
  owedToMeTotal: number
  iOwe: BalanceDto[]
  iOweTotal: number
  recent: ActivityDto[]
}

export interface SavingsDto {
  currency: string
  percent: number
  setAside: number
  accounts: AccountDto[]
  total: number
  investPercent: number
  forInvesting: number
  goals: { id: string; name: string; target: number; saved: number }[]
  entries: { id: string; date: string; amount: number; note: string | null }[]
}

export interface PlanningSettingsDto { paydayDay: number; nextPayday: string | null; savingsPercent: number; investPercent: number }

const get = async <T>(path: string, params?: object) => (await api.get<T>(`/api/v1${path}`, { params })).data
const post = async <T>(path: string, body?: unknown, params?: object) => (await api.post<T>(`/api/v1${path}`, body, { params })).data
const put = async <T>(path: string, body: unknown) => (await api.put<T>(`/api/v1${path}`, body)).data
const remove = async (path: string) => { await api.delete(`/api/v1${path}`) }

export const getSummary = () => get<SummaryDto>('/planning/summary')
export const getActivity = (start: string, end: string) => get<ActivityDto[]>('/planning/activity', { start, end })
export const getPlanningSettings = () => get<PlanningSettingsDto>('/planning/settings')
export const updatePlanningSettings = (settings: PlanningSettingsDto) => put<PlanningSettingsDto>('/planning/settings', settings)

export const getExpense = (id: string) => get<ExpenseDto>(`/expenses/${id}`)
export const saveExpense = (expense: ExpenseRequest, id?: string) =>
  id ? put<ExpenseDto>(`/expenses/${id}`, expense) : post<ExpenseDto>('/expenses', expense)
export const previewExpense = (expense: ExpenseRequest, id?: string) =>
  post<ExpensePreviewDto>('/expenses/preview', { ...expense, allowDuplicate: true }, { id })
export const deleteExpense = (id: string) => remove(`/expenses/${id}`)
export const listInstallmentPurchases = () => get<ExpenseDto[]>('/expenses/installments')

export const listStatements = () => get<StatementDto[]>('/cards/statements')
export const payStatement = (cardId: number, body: { accountId: string; dueDate: string; date: string }) =>
  post<void>(`/cards/${cardId}/statement-payments`, body)

export const listRecurring = () => get<RecurringExpenseDto[]>('/recurring-expenses')
export const saveRecurring = (body: RecurringExpenseRequest, id?: string) =>
  id ? put<RecurringExpenseDto>(`/recurring-expenses/${id}`, body) : post<RecurringExpenseDto>('/recurring-expenses', body)
export const deleteRecurring = (id: string) => remove(`/recurring-expenses/${id}`)
export const payRecurring = (id: string, body: { amount: number; date: string }) => post<void>(`/recurring-expenses/${id}/pay`, body)
export const skipRecurring = (id: string) => post<void>(`/recurring-expenses/${id}/skip`)

export const getSavings = () => get<SavingsDto>('/planning/savings')
export const addSavingsEntry = (body: { amount: number; date: string; note: string | null }) => post<void>('/planning/savings/entries', body)
export const deleteSavingsEntry = (id: string) => remove(`/planning/savings/entries/${id}`)
export const saveGoal = (body: { name: string; target: number }, id?: string) =>
  id ? put<void>(`/planning/goals/${id}`, body) : post<void>('/planning/goals', body)
export const deleteGoal = (id: string) => remove(`/planning/goals/${id}`)
export const orderGoals = (ids: string[]) => put<void>('/planning/goals/order', ids)

export const undoRepayment = (paymentId: string) => remove(`/payments/${paymentId}`)
