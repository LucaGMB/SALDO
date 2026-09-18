import api from '@/lib/axios'
import type { AuthResponse, AuthStatusResponse, LoginPayload, RegisterPayload } from '@/types/api'

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/api/v1/auth/login', payload)
  return data
}

export async function register(payload: RegisterPayload): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/api/v1/auth/register', payload)
  return data
}

export async function getAuthStatus(): Promise<AuthStatusResponse> {
  const { data } = await api.get<AuthStatusResponse>('/api/v1/auth/status')
  return data
}

export async function refreshToken(): Promise<string> {
  const { data } = await api.post<{ token?: string; accessToken?: string } | string>(
    '/api/v1/auth/refresh'
  )
  if (typeof data === 'string') return data
  return data.token ?? data.accessToken ?? ''
}

export async function logout(): Promise<void> {
  await api.post('/api/v1/auth/logout')
}
