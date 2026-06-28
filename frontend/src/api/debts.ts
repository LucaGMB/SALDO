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

export async function createDebt(payload: Record<string, unknown>): Promise<DebtDto> {
  const { data } = await api.post<DebtDto>('/api/v1/debts', payload)
  return data
}

export async function updateDebt(
  id: string,
  payload: Record<string, unknown>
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

export async function bulkPayDebts(debtIds: string[]): Promise<void> {
  await api.post('/api/v1/debts/bulk-payments', { debtIds })
}
