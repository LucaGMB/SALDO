import api from '@/lib/axios'
import type { MigrationExportDto, MigrationSummaryDto, MigrationRemoteRequest } from '@/types/api'

export async function exportMigrationData(): Promise<MigrationExportDto> {
  const { data } = await api.get<MigrationExportDto>('/api/v1/migration/export')
  return data
}

export async function importMigrationData(payload: MigrationExportDto): Promise<MigrationSummaryDto> {
  const { data } = await api.post<MigrationSummaryDto>('/api/v1/migration/import', payload)
  return data
}

export async function importRemoteMigration(payload: MigrationRemoteRequest): Promise<MigrationSummaryDto> {
  const { data } = await api.post<MigrationSummaryDto>('/api/v1/migration/import-remote', payload)
  return data
}
