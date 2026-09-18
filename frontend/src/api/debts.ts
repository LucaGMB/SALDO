import api from '@/lib/axios'
import type { DebtSummaryDto, DebtDto, DebtStatsDto, InstallmentSummaryDto, PageResponse } from '@/types/api'

export interface ListDebtsParams {
  page?: number
  size?: number
  status?: string
  showArchived?: boolean
  childOnly?: boolean
  sortBy?: string
  sortDir?: string
}

export async function listDebts(
  params?: ListDebtsParams
): Promise<PageResponse<DebtSummaryDto>> {
  const { data } = await api.get<PageResponse<DebtSummaryDto>>('/api/v1/debts', { params })
  return data
}

export async function getDebt(id: string): Promise<DebtDto> {
  const { data } = await api.get<DebtDto>(`/api/v1/debts/${id}`)
  return data
}

export async function getDebtStats(): Promise<DebtStatsDto> {
  const { data } = await api.get<DebtStatsDto>('/api/v1/debts/stats')
  return data
}

export async function listInstallments(parentId: string): Promise<InstallmentSummaryDto[]> {
  const { data } = await api.get<InstallmentSummaryDto[]>(`/api/v1/debts/${parentId}/installments`)
  return data
}

export interface CreateDebtPayload {
  description: string
  originalAmount: number
  originalCurrency: string
  settlementCurrency: string | null
  dueDate: string | null
  estimatedExchangeRate: number | null
  manualExchangeRate: number | null
  creditorUserId: string | null
  creditorContactId: string | null
  debtorUserId: string | null
  debtorContactId: string | null
  interestConfig: {
    interestEnabled: boolean
    rate: number | null
    interestType: string | null
    accrualFrequency: string | null
    startDate: string | null
  }
  recurringConfig: {
    recurringEnabled: boolean
    frequency: string | null
    intervalValue: number | null
    startDate: string | null
    endDate: string | null
    totalInstallments: number | null
  }
  installmentConfig: {
    enabled: boolean
    dateMode: string
    totalInstallments: number
    firstClosingDate: string | null
    firstDueDate: string | null
    items: { number: number; amount: number; closingDate: string; dueDate: string }[] | null
    cardId?: number | null
  } | null
  accountId?: string | null
}

export interface UpdateDebtPayload {
  description?: string
  originalAmount?: number
  dueDate?: string | null
  closingDate?: string | null
  totalInstallments?: number | null
  settlementCurrency?: string | null
  estimatedExchangeRate?: number | null
  manualExchangeRate?: number | null
}

export async function createDebt(payload: CreateDebtPayload): Promise<DebtDto> {
  const { data } = await api.post<DebtDto>('/api/v1/debts', payload)
  return data
}

export async function updateDebt(
  id: string,
  payload: UpdateDebtPayload
): Promise<DebtDto> {
  const { data } = await api.patch<DebtDto>(`/api/v1/debts/${id}`, payload)
  return data
}

export async function archiveDebt(id: string): Promise<void> {
  await api.patch(`/api/v1/debts/${id}/archive`)
}

export async function sendDebtInvitation(debtId: string): Promise<void> {
  await api.post('/api/v1/invitations', { debtId })
}

export async function deleteDebt(id: string): Promise<void> {
  await api.delete(`/api/v1/debts/${id}`)
}

export async function bulkPayDebts(debtIds: string[], accountId?: string | null): Promise<void> {
  await api.post('/api/v1/debts/bulk-payments', { debtIds, accountId })
}

export async function splitExpense(payload: import('@/types/api').SplitExpenseRequest): Promise<import('@/types/api').SplitExpenseResultDto> {
  const { data } = await api.post<import('@/types/api').SplitExpenseResultDto>('/api/v1/debts/split', payload)
  return data
}

export async function compensateDebts(payload: import('@/types/api').DebtCompensationRequest): Promise<import('@/types/api').DebtCompensationResultDto> {
  const { data } = await api.post<import('@/types/api').DebtCompensationResultDto>('/api/v1/debts/compensate', payload)
  return data
}

