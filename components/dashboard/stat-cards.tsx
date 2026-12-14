'use client'

import { useStats } from '@/hooks/use-fairlens'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

export function StatCards() {
  const { data, error, isLoading } = useStats()

  const items = [
    { label: 'Analyses run', value: data?.total_analyses },
    { label: 'Datasets uploaded', value: data?.datasets_uploaded },
    { label: 'Rows analyzed', value: data?.rows_analyzed },
    { label: 'Flagged for bias', value: data?.flagged_analyses, alert: (data?.flagged_analyses ?? 0) > 0 },
  ]

  return (
    <section aria-label="Analysis statistics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex flex-col gap-1.5 rounded-xl border border-border bg-card/85 p-5 shadow-md shadow-black/20 backdrop-blur-md transition-colors hover:border-primary/35"
        >
          <span className="text-sm text-muted-foreground">{item.label}</span>
          <span
            className={cn(
              'font-mono text-2xl font-medium tabular-nums md:text-3xl',
              item.alert ? 'text-destructive' : 'text-foreground',
              isLoading && 'animate-pulse text-muted-foreground',
            )}
          >
            {error ? '—' : item.value == null ? '···' : formatNumber(item.value)}
          </span>
        </div>
      ))}
    </section>
  )
}
