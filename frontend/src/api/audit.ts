import api from '@/lib/axios'
import type { AuditLogDto, PageResponse } from '@/types/api'

export interface GetAuditLogParams {
  page?: number
  size?: number
  sort?: string
}

export async function getAuditLog(
  entityType: string,
  entityId: string,
  params?: GetAuditLogParams
): Promise<PageResponse<AuditLogDto>> {
  const { data } = await api.get<PageResponse<AuditLogDto>>('/api/v1/audit', {
    params: { entityType, entityId, ...params },
  })
  return data
}
