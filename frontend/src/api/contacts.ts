import api from '@/lib/axios'
import type { ContactBalanceDto, ContactDebtItemDto, ContactDto, PageResponse } from '@/types/api'

export interface ListContactsParams {
  page?: number
  size?: number
  search?: string
  sort?: string
}

export async function listContacts(
  params?: ListContactsParams
): Promise<PageResponse<ContactDto>> {
  const { data } = await api.get<PageResponse<ContactDto>>('/api/v1/contacts', { params })
  return data
}

export async function getContact(id: string): Promise<ContactDto> {
  const { data } = await api.get<ContactDto>(`/api/v1/contacts/${id}`)
  return data
}

export interface CreateContactPayload {
  firstName: string
  lastName: string | null
  nickname: string | null
  email: string | null
  phone: string | null
  notes: string | null
  autoAcceptDebts: boolean
}

export interface UpdateContactPayload {
  firstName?: string
  lastName?: string | null
  nickname?: string | null
  email?: string | null
  phone?: string | null
  notes?: string | null
  autoAcceptDebts?: boolean
}

export async function createContact(payload: CreateContactPayload): Promise<ContactDto> {
  const { data } = await api.post<ContactDto>('/api/v1/contacts', payload)
  return data
}

export async function updateContact(
  id: string,
  payload: UpdateContactPayload
): Promise<ContactDto> {
  const { data } = await api.patch<ContactDto>(`/api/v1/contacts/${id}`, payload)
  return data
}

export async function deleteContact(id: string): Promise<void> {
  await api.delete(`/api/v1/contacts/${id}`)
}

export interface InviteContactResult {
  type: 'already_linked' | 'no_email' | 'no_match' | 'invitation_sent' | 'invitation_pending'
  contact: ContactDto
  inviteLink: string | null
}

export async function inviteContact(id: string): Promise<InviteContactResult> {
  const { data } = await api.post<InviteContactResult>(`/api/v1/contacts/${id}/invite`)
  return data
}

export async function getContactBalances(): Promise<ContactBalanceDto[]> {
  const { data } = await api.get<ContactBalanceDto[]>('/api/v1/contacts/balances')
  return data
}

export async function getContactDebts(id: string): Promise<ContactDebtItemDto[]> {
  const { data } = await api.get<ContactDebtItemDto[]>(`/api/v1/contacts/${id}/debts`)
  return data
}
