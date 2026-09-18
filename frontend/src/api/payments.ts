import api from '@/lib/axios'
import type { PaymentDto, PageResponse } from '@/types/api'

export interface ListPaymentsParams {
  page?: number
  size?: number
  sort?: string
}

export async function listPayments(
  debtId: string,
  params?: ListPaymentsParams
): Promise<PageResponse<PaymentDto>> {
  const { data } = await api.get<PageResponse<PaymentDto>>(
    `/api/v1/debts/${debtId}/payments`,
    { params }
  )
  return data
}

export interface RecordPaymentPayload {
  amount: number
  currency: string
  paidAt: string
  description: string | null
  exchangeRate: number | null
  accountId?: string | null
}

export async function recordPayment(
  debtId: string,
  payload: RecordPaymentPayload
): Promise<PaymentDto> {
  const { data } = await api.post<PaymentDto>(`/api/v1/debts/${debtId}/payments`, payload)
  return data
}
