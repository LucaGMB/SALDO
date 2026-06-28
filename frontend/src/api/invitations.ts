import api from '@/lib/axios'
import type { InvitationDto, PageResponse } from '@/types/api'

export interface ListInvitationsParams {
  page?: number
  size?: number
  sort?: string
}

export async function listSent(
  params?: ListInvitationsParams
): Promise<PageResponse<InvitationDto>> {
  const { data } = await api.get<PageResponse<InvitationDto>>('/api/v1/invitations/sent', {
    params,
  })
  return data
}

export async function listReceived(
  params?: ListInvitationsParams
): Promise<PageResponse<InvitationDto>> {
  const { data } = await api.get<PageResponse<InvitationDto>>('/api/v1/invitations/received', {
    params,
  })
  return data
}

export async function createInvitation(
  payload: Record<string, unknown>
): Promise<InvitationDto> {
  const { data } = await api.post<InvitationDto>('/api/v1/invitations', payload)
  return data
}

export async function getPreview(token: string): Promise<InvitationDto> {
  const { data } = await api.get<InvitationDto>(`/api/v1/invitations/preview/${token}`)
  return data
}

export async function acceptInvitation(token: string): Promise<void> {
  await api.post(`/api/v1/invitations/${token}/accept`)
}

export async function declineInvitation(token: string): Promise<void> {
  await api.post(`/api/v1/invitations/${token}/decline`)
}

export async function cancelInvitation(id: string): Promise<void> {
  await api.delete(`/api/v1/invitations/${id}`)
}
