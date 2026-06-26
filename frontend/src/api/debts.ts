import api from '@/lib/axios'
import type { DebtSummaryDto, DebtDto, PageResponse } from '@/types/api'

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

export async function createDebt(payload: Record<string, unknown>): Promise<DebtDto> {
  const { data } = await api.post<DebtDto>('/api/debts', payload)
  return data
}

export async function updateDebt(
  id: string,
  payload: Record<string, unknown>
): Promise<DebtDto> {
  const { data } = await api.patch<DebtDto>(`/api/debts/${id}`, payload)
  return data
}

export async function archiveDebt(id: string): Promise<void> {
  await api.post(`/api/debts/${id}/archive`)
}

export async function deleteDebt(id: string): Promise<void> {
  await api.delete(`/api/debts/${id}`)
}
