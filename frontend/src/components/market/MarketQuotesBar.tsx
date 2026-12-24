import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getMarketQuotes, refreshMarketQuotes } from '@/api/market'
import { Button } from '@/components/ui/button'
import { RefreshCw, TrendingUp } from 'lucide-react'
import { toast } from '@/hooks/useToast'
import { format } from 'date-fns'

export function MarketQuotesBar() {
  const queryClient = useQueryClient()

  const { data: quotes = [], isLoading } = useQuery({
    queryKey: ['market-quotes'],
    queryFn: getMarketQuotes,
    refetchInterval: 1000 * 60 * 5, // 5 min
  })

  const refreshMutation = useMutation({
    mutationFn: refreshMarketQuotes,
    onSuccess: (data) => {
      queryClient.setQueryData(['market-quotes'], data)
      queryClient.invalidateQueries({ queryKey: ['portfolio-summary'] })
      queryClient.invalidateQueries({ queryKey: ['investment-sectors'] })
      toast({ title: 'Cotizaciones actualizadas', description: 'Precios de mercado y dólar al día.' })
    },
    onError: () => {
      toast({ title: 'Error', description: 'No se pudieron refrescar las cotizaciones.', variant: 'destructive' })
    },
  })

  if (isLoading && quotes.length === 0) {
    return (
      <div className="h-12 w-full rounded-xl bg-muted/40 animate-pulse flex items-center px-4">
        <span className="text-xs text-muted-foreground">Cargando cotizaciones de mercado...</span>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 px-4 rounded-xl border bg-card/60 backdrop-blur-sm shadow-sm">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary shrink-0 mr-1">
          <TrendingUp className="h-3.5 w-3.5" />
          <span>Mercado:</span>
        </div>

        {quotes.map((q) => {
          const isArs = q.currency === 'ARS'
          const formattedPrice = isArs
            ? `$${q.price.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
            : `USD $${q.price.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`

          return (
            <div
              key={q.symbol}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/60 hover:bg-muted text-xs shrink-0 transition-colors"
              title={`Fuente: ${q.source} • Act: ${q.updatedAt ? format(new Date(q.updatedAt), 'HH:mm') : ''}`}
            >
              <span className="font-medium text-muted-foreground">{q.name}:</span>
              <span className="font-bold text-foreground">{formattedPrice}</span>
              {q.source === 'DEFAULT' && <span className="text-muted-foreground">de ejemplo, sin actualizar</span>}
              {q.variation24h != null && (
                <span
                  className={`font-semibold ${
                    q.variation24h >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {q.variation24h >= 0 ? '+' : ''}
                  {q.variation24h.toFixed(2)}%
                </span>
              )}
            </div>
          )
        })}
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-2 text-xs gap-1.5 shrink-0 text-muted-foreground hover:text-foreground"
        onClick={() => refreshMutation.mutate()}
        disabled={refreshMutation.isPending}
      >
        <RefreshCw className={`h-3.5 w-3.5 ${refreshMutation.isPending ? 'animate-spin' : ''}`} />
        <span>Actualizar</span>
      </Button>
    </div>
  )
}
