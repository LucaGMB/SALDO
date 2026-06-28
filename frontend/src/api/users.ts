import api from '@/lib/axios'
import type { UserDto } from '@/types/api'

export async function getMe(): Promise<UserDto> {
  const { data } = await api.get<UserDto>('/api/users/me')
  return data
}

export interface UpdateMePayload {
  displayName?: string
  preferredCurrency?: string
  numberFormat?: string
}

export async function updateMe(payload: UpdateMePayload): Promise<UserDto> {
  const { data } = await api.patch<UserDto>('/api/users/me', payload)
  return data
}
