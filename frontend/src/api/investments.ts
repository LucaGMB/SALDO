import api from '@/lib/axios'
import type {
  PortfolioSummaryDto,
  PortfolioHoldingDto,
  CreatePortfolioHoldingPayload,
  UpdatePortfolioHoldingPayload,
  InvestmentSectorDto,
  CreateInvestmentSectorPayload,
  UpdateInvestmentSectorPayload,
  InvestmentThesisDto,
  CreateInvestmentThesisPayload,
  UpdateInvestmentThesisPayload,
} from '@/types/api'

export async function getPortfolioSummary(): Promise<PortfolioSummaryDto> {
  const { data } = await api.get<PortfolioSummaryDto>('/api/v1/investments/summary')
  return data
}

export async function listHoldings(sectorId?: string): Promise<PortfolioHoldingDto[]> {
  const { data } = await api.get<PortfolioHoldingDto[]>('/api/v1/investments/holdings', {
    params: { sectorId },
  })
  return data
}

export async function getHolding(id: string): Promise<PortfolioHoldingDto> {
  const { data } = await api.get<PortfolioHoldingDto>(`/api/v1/investments/holdings/${id}`)
  return data
}

export async function createHolding(payload: CreatePortfolioHoldingPayload): Promise<PortfolioHoldingDto> {
  const { data } = await api.post<PortfolioHoldingDto>('/api/v1/investments/holdings', payload)
  return data
}

export async function updateHolding(id: string, payload: UpdatePortfolioHoldingPayload): Promise<PortfolioHoldingDto> {
  const { data } = await api.put<PortfolioHoldingDto>(`/api/v1/investments/holdings/${id}`, payload)
  return data
}

export async function updateHoldingPrice(id: string, price: number): Promise<PortfolioHoldingDto> {
  const { data } = await api.patch<PortfolioHoldingDto>(`/api/v1/investments/holdings/${id}/price`, { price })
  return data
}

export async function deleteHolding(id: string): Promise<void> {
  await api.delete(`/api/v1/investments/holdings/${id}`)
}

export async function listSectors(): Promise<InvestmentSectorDto[]> {
  const { data } = await api.get<InvestmentSectorDto[]>('/api/v1/investments/sectors')
  return data
}

export async function createSector(payload: CreateInvestmentSectorPayload): Promise<InvestmentSectorDto> {
  const { data } = await api.post<InvestmentSectorDto>('/api/v1/investments/sectors', payload)
  return data
}

export async function updateSector(id: string, payload: UpdateInvestmentSectorPayload): Promise<InvestmentSectorDto> {
  const { data } = await api.put<InvestmentSectorDto>(`/api/v1/investments/sectors/${id}`, payload)
  return data
}

export async function deleteSector(id: string): Promise<void> {
  await api.delete(`/api/v1/investments/sectors/${id}`)
}

export async function listTheses(sectorId?: string): Promise<InvestmentThesisDto[]> {
  const { data } = await api.get<InvestmentThesisDto[]>('/api/v1/investments/theses', {
    params: { sectorId },
  })
  return data
}

export async function getThesis(id: string): Promise<InvestmentThesisDto> {
  const { data } = await api.get<InvestmentThesisDto>(`/api/v1/investments/theses/${id}`)
  return data
}

export async function createThesis(payload: CreateInvestmentThesisPayload): Promise<InvestmentThesisDto> {
  const { data } = await api.post<InvestmentThesisDto>('/api/v1/investments/theses', payload)
  return data
}

export async function updateThesis(id: string, payload: UpdateInvestmentThesisPayload): Promise<InvestmentThesisDto> {
  const { data } = await api.put<InvestmentThesisDto>(`/api/v1/investments/theses/${id}`, payload)
  return data
}

export async function deleteThesis(id: string): Promise<void> {
  await api.delete(`/api/v1/investments/theses/${id}`)
}
