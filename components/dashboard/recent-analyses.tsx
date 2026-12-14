'use client'

import Link from 'next/link'
import { ArrowRight, FileSpreadsheet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorPanel, LoadingPanel } from '@/components/state-panel'
import { VerdictBadge } from '@/components/verdict-badge'
import { useAnalyses } from '@/hooks/use-fairlens'
import { formatDate, formatNumber, formatRatio } from '@/lib/format'
import { cn } from '@/lib/utils'

export function RecentAnalyses() {
  const { data, error, isLoading } = useAnalyses()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent analyses</CardTitle>
        <CardDescription>Fairness ratio is the lowest group selection rate relative to the reference group.</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/reports" />}>
            All reports
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <LoadingPanel label="Loading analyses…" />
        ) : error ? (
          <ErrorPanel message={error.message} />
        ) : !data?.length ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
            <p className="text-sm text-muted-foreground">No analyses yet.</p>
            <Button nativeButton={false} render={<Link href="/upload" />}>
              Upload a dataset
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {data.slice(0, 6).map((analysis) => (
              <li key={analysis.id}>
                <Link
                  href={`/analysis/${analysis.id}`}
                  className="flex flex-col gap-3 rounded-xl px-3 py-4 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/15 text-primary">
                      <FileSpreadsheet className="size-4" aria-hidden="true" />
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{analysis.dataset_name}</span>
                      <span className="text-sm text-muted-foreground">
                        {formatDate(analysis.created_at)} · {formatNumber(analysis.row_count)} rows · {analysis.group_count}{' '}
                        groups by <span className="font-mono text-xs">{analysis.group_column}</span>
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center gap-4 pl-12 sm:pl-0">
                    <span className="flex flex-col items-end">
                      <span
                        className={cn(
                          'font-mono text-lg tabular-nums',
                          analysis.verdict === 'potential_bias' ? 'text-destructive' : 'text-success',
                        )}
                      >
                        {formatRatio(analysis.disparate_impact_ratio)}
                      </span>
                      <span className="text-xs text-muted-foreground">fairness ratio</span>
                    </span>
                    <VerdictBadge verdict={analysis.verdict} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
