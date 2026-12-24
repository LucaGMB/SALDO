import api from '@/lib/axios'
import type { CardDto } from '@/types/api'

export interface CreateCardPayload {
  name: string
  currency?: string
  closingDay?: number
  dueDay?: number
  currentClosingDate: string | null
  currentDueDate: string | null
}

export interface UpdateCardPayload {
  name?: string
  currency?: string
  closingDay?: number
  dueDay?: number
  currentClosingDate: string | null
  currentDueDate: string | null
}

export async function listCards(): Promise<CardDto[]> {
  const { data } = await api.get<CardDto[]>('/api/v1/cards')
  return data
}

export async function createCard(payload: CreateCardPayload): Promise<CardDto> {
  const { data } = await api.post<CardDto>('/api/v1/cards', payload)
  return data
}

export async function updateCard(id: number, payload: UpdateCardPayload): Promise<CardDto> {
  const { data } = await api.patch<CardDto>(`/api/v1/cards/${id}`, payload)
  return data
}

export async function deleteCard(id: number): Promise<void> {
  await api.delete(`/api/v1/cards/${id}`)
}
