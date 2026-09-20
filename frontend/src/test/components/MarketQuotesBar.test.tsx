import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MarketQuotesBar } from '../../components/market/MarketQuotesBar'
import { getMarketQuotes } from '@/api/market'
import type { MarketQuoteDto } from '@/types/api'

vi.mock('@/api/market', () => ({
  getMarketQuotes: vi.fn(),
  refreshMarketQuotes: vi.fn(),
}))

const quotes: MarketQuoteDto[] = [
  {
    symbol: 'USD',
    name: 'Dólar',
    source: 'oficial',
    price: 1500,
    currency: 'ARS',
    variation24h: 2.5,
    updatedAt: '2026-01-01T12:00:00.000Z',
  },
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    source: 'binance',
    price: 100,
    currency: 'USD',
    variation24h: -1.25,
    updatedAt: '2026-01-01T12:00:00.000Z',
  },
]

function renderBar() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MarketQuotesBar />
    </QueryClientProvider>
  )
}

describe('MarketQuotesBar', () => {
  beforeEach(() => {
    vi.mocked(getMarketQuotes).mockReset()
  })

  it('renders quotes with name and formatted currency', async () => {
    vi.mocked(getMarketQuotes).mockResolvedValue(quotes)
    renderBar()

    expect(await screen.findByText('Dólar:')).toBeInTheDocument()
    expect(screen.getByText('Bitcoin:')).toBeInTheDocument()
    expect(screen.getByText(/\$1[.,]500/)).toBeInTheDocument()
    expect(screen.getByText('USD $100')).toBeInTheDocument()
  })

  it('shows positive variation with a positive style', async () => {
    vi.mocked(getMarketQuotes).mockResolvedValue(quotes)
    renderBar()

    const positive = await screen.findByText('+2.50%')
    expect(positive.className).toContain('text-emerald-600')
  })

  it('shows negative variation with a negative style', async () => {
    vi.mocked(getMarketQuotes).mockResolvedValue(quotes)
    renderBar()

    const negative = await screen.findByText('-1.25%')
    expect(negative.className).toContain('text-rose-600')
  })

  it('shows the loading state while quotes are being fetched', () => {
    vi.mocked(getMarketQuotes).mockReturnValue(new Promise(() => {}))
    renderBar()

    expect(screen.getByText('Cargando cotizaciones de mercado...')).toBeInTheDocument()
  })

  it('renders the refresh button', async () => {
    vi.mocked(getMarketQuotes).mockResolvedValue(quotes)
    renderBar()

    expect(await screen.findByRole('button', { name: /actualizar/i })).toBeInTheDocument()
  })
})
