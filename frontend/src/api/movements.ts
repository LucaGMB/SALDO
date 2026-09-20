import api from '@/lib/axios'
import type {
  MovementDto,
  MovementType,
  CreateMovementPayload,
  UpdateMovementPayload,
  MovementStatsDto,
  PageResponse,
} from '@/types/api'

export interface ListMovementsParams {
  type?: MovementType
  accountId?: string
  categoryId?: string
  startDate?: string
  endDate?: string
  page?: number
  size?: number
  sortBy?: string
  sortDir?: 'asc' | 'desc'
}

export async function listMovements(params?: ListMovementsParams): Promise<PageResponse<MovementDto>> {
  const { data } = await api.get<PageResponse<MovementDto>>('/api/v1/movements', { params })
  return data
}

export interface ExportMovementsParams {
  type?: MovementType
  accountId?: string
  categoryId?: string
  startDate?: string
  endDate?: string
}

export async function exportMovementsCsv(params?: ExportMovementsParams): Promise<Blob> {
  const { data } = await api.get<Blob>('/api/v1/movements/export', { params, responseType: 'blob' })
  return data
}

export async function getMovementStats(startDate?: string, endDate?: string): Promise<MovementStatsDto> {
  const { data } = await api.get<MovementStatsDto>('/api/v1/movements/stats', {
    params: { startDate, endDate },
  })
  return data
}

export async function getMovement(id: string): Promise<MovementDto> {
  const { data } = await api.get<MovementDto>(`/api/v1/movements/${id}`)
  return data
}

export async function createMovement(payload: CreateMovementPayload): Promise<MovementDto> {
  const { data } = await api.post<MovementDto>('/api/v1/movements', payload)
  return data
}

export async function updateMovement(id: string, payload: UpdateMovementPayload): Promise<MovementDto> {
  const { data } = await api.patch<MovementDto>(`/api/v1/movements/${id}`, payload)
  return data
}

export async function deleteMovement(id: string): Promise<void> {
  await api.delete(`/api/v1/movements/${id}`)
}
