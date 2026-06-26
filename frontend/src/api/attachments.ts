import api from '@/lib/axios'
import type { AttachmentDto } from '@/types/api'

export async function listAttachments(debtId: string): Promise<AttachmentDto[]> {
  const { data } = await api.get<AttachmentDto[]>(`/api/debts/${debtId}/attachments`)
  return data
}

export async function uploadAttachment(debtId: string, file: File): Promise<AttachmentDto> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await api.post<AttachmentDto>(
    `/api/debts/${debtId}/attachments`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  )
  return data
}

export async function deleteAttachment(id: string): Promise<void> {
  await api.delete(`/api/attachments/${id}`)
}

export function getDownloadUrl(id: string): string {
  return `/api/attachments/${id}/download`
}
