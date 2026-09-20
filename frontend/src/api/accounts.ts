import api from '@/lib/axios'
import type {
  AccountDto,
  AccountReconciliationDto,
  CreateAccountPayload,
  UpdateAccountPayload,
} from '@/types/api'

export async function listAccounts(includeArchived = false): Promise<AccountDto[]> {
  const { data } = await api.get<AccountDto[]>('/api/v1/accounts', {
    params: { includeArchived },
  })
  return data
}

export async function getAccount(id: string): Promise<AccountDto> {
  const { data } = await api.get<AccountDto>(`/api/v1/accounts/${id}`)
  return data
}

export async function createAccount(payload: CreateAccountPayload): Promise<AccountDto> {
  const { data } = await api.post<AccountDto>('/api/v1/accounts', payload)
  return data
}

export async function updateAccount(id: string, payload: UpdateAccountPayload): Promise<AccountDto> {
  const { data } = await api.patch<AccountDto>(`/api/v1/accounts/${id}`, payload)
  return data
}

export async function deleteAccount(id: string): Promise<void> {
  await api.delete(`/api/v1/accounts/${id}`)
}

export async function reconcileAccount(id: string, autoFix = false): Promise<AccountReconciliationDto> {
  const { data } = await api.post<AccountReconciliationDto>(`/api/v1/accounts/${id}/reconcile`, null, {
    params: { autoFix },
  })
  return data
}
