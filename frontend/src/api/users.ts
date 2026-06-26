import api from '@/lib/axios'
import type { UserDto } from '@/types/api'

export async function getMe(): Promise<UserDto> {
  const { data } = await api.get<UserDto>('/api/users/me')
  return data
}

export async function updateMe(payload: Record<string, unknown>): Promise<UserDto> {
  const { data } = await api.patch<UserDto>('/api/users/me', payload)
  return data
}
