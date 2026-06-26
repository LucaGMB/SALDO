import api from '@/lib/axios'

export async function refreshToken(): Promise<string> {
  const { data } = await api.post<{ token?: string; accessToken?: string } | string>(
    '/api/auth/refresh'
  )
  if (typeof data === 'string') return data
  return data.token ?? data.accessToken ?? ''
}

export async function logout(): Promise<void> {
  await api.post('/api/auth/logout')
}

