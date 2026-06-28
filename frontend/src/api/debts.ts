import api from '@/lib/axios'
import type { DebtSummaryDto, DebtDto, DebtStatsDto, InstallmentSummaryDto, PageResponse } from '@/types/api'

export interface ListDebtsParams {
  page?: number
  size?: number
  status?: string
  showArchived?: boolean
  sortBy?: string
  sortDir?: string
}

export async function listDebts(
  params?: ListDebtsParams
): Promise<PageResponse<DebtSummaryDto>> {
  const { data } = await api.get<PageResponse<DebtSummaryDto>>('/api/debts', { params })
  return data
}

export async function getDebt(id: string): Promise<DebtDto> {
  const { data } = await api.get<DebtDto>(`/api/debts/${id}`)
  return data
}

export async function getDebtStats(): Promise<DebtStatsDto> {
  const { data } = await api.get<DebtStatsDto>('/api/debts/stats')
  return data
}

export async function listInstallments(parentId: string): Promise<InstallmentSummaryDto[]> {
  const { data } = await api.get<InstallmentSummaryDto[]>(`/api/debts/${parentId}/installments`)
  return data
}

export interface CreateDebtPayload {
  description: string
  originalAmount: number
  originalCurrency: string
  settlementCurrency: string | null
  dueDate: string | null
  estimatedExchangeRate: null
  manualExchangeRate: null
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
  } | null
}

export interface UpdateDebtPayload {
  description?: string
  originalAmount?: number
  dueDate?: string | null
  closingDate?: string | null
  totalInstallments?: number | null
}

export async function createDebt(payload: CreateDebtPayload): Promise<DebtDto> {
  const { data } = await api.post<DebtDto>('/api/debts', payload)
  return data
}

export async function updateDebt(
  id: string,
  payload: UpdateDebtPayload
): Promise<DebtDto> {
  const { data } = await api.patch<DebtDto>(`/api/debts/${id}`, payload)
  return data
}

export async function archiveDebt(id: string): Promise<void> {
  await api.post(`/api/debts/${id}/archive`)
}

export async function sendDebtInvitation(id: string): Promise<void> {
  await api.post(`/api/debts/${id}/invite`)
}

export async function deleteDebt(id: string): Promise<void> {
  await api.delete(`/api/debts/${id}`)
}

export async function bulkPayDebts(debtIds: string[]): Promise<void> {
  await api.post('/api/debts/bulk-pay', { debtIds })
}
