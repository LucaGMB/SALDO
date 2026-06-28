import api from '@/lib/axios'
import type { UserDto } from '@/types/api'

export async function getMe(): Promise<UserDto> {
  const { data } = await api.get<UserDto>('/api/v1/users/me')
  return data
}

export async function updateMe(payload: Record<string, unknown>): Promise<UserDto> {
  const { data } = await api.patch<UserDto>('/api/users/me', payload)
  return data
}

export async function updateInstallmentsPreference(expanded: boolean): Promise<UserDto> {
  const { data } = await api.patch<UserDto>('/api/users/me', { installmentsExpandedDefault: expanded })
  return data
}
