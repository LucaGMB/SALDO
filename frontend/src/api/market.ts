import api from '@/lib/axios'
import type { MarketQuoteDto } from '@/types/api'

export async function getMarketQuotes(): Promise<MarketQuoteDto[]> {
  const { data } = await api.get<MarketQuoteDto[]>('/api/v1/market/quotes')
  return data
}

export async function refreshMarketQuotes(): Promise<MarketQuoteDto[]> {
  const { data } = await api.post<MarketQuoteDto[]>('/api/v1/market/quotes/refresh')
  return data
}
