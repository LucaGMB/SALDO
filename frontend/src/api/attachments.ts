import api from '@/lib/axios'
import type { AttachmentDto } from '@/types/api'

interface PresignedUrlResponse {
  attachmentId: string
  uploadUrl: string
  fileKey: string
}

export async function listAttachments(debtId: string): Promise<AttachmentDto[]> {
  const { data } = await api.get<AttachmentDto[]>(`/api/v1/debts/${debtId}/attachments`)
  return data
}

export async function uploadAttachment(debtId: string, file: File): Promise<AttachmentDto> {
  const presign = await api.post<PresignedUrlResponse>(
    `/api/v1/debts/${debtId}/attachments/uploads`,
    null,
    {
      params: {
        filename: file.name,
        contentType: file.type,
        fileSizeBytes: file.size,
      },
    }
  )

  const { uploadUrl } = presign.data

  await fetch(uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type },
  })

  const { data } = await api.get<AttachmentDto[]>(`/api/v1/debts/${debtId}/attachments`)
  const attachment = data.find((a) => a.id === presign.data.attachmentId)
  if (!attachment) throw new Error('Attachment not found after upload')
  return attachment
}

export async function uploadPaymentAttachment(paymentId: string, file: File): Promise<AttachmentDto> {
  const presign = await api.post<PresignedUrlResponse>(
    `/api/v1/payments/${paymentId}/attachments/uploads`,
    null,
    {
      params: {
        filename: file.name,
        contentType: file.type,
        fileSizeBytes: file.size,
      },
    }
  )

  await fetch(presign.data.uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type },
  })

  const { data } = await api.get<AttachmentDto[]>(`/api/v1/payments/${paymentId}/attachments`)
  const attachment = data.find((a) => a.id === presign.data.attachmentId)
  if (!attachment) throw new Error('Attachment not found after upload')
  return attachment
}

export async function deleteAttachment(id: string): Promise<void> {
  await api.delete(`/api/v1/attachments/${id}`)
}

export async function getDownloadUrl(id: string): Promise<string> {
  const { data } = await api.get<string>(`/api/v1/attachments/${id}/download`)
  return data
}
