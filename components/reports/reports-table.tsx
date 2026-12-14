'use client'

import Link from 'next/link'
import { ReportDownloads } from '@/components/report-downloads'
import { ErrorPanel, LoadingPanel } from '@/components/state-panel'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { VerdictBadge } from '@/components/verdict-badge'
import { useAnalyses } from '@/hooks/use-fairlens'
import { formatDate, formatNumber, formatRatio } from '@/lib/format'
import { cn } from '@/lib/utils'

export function ReportsTable() {
  const { data, error, isLoading } = useAnalyses()

  if (isLoading) return <LoadingPanel label="Loading reports…" />
  if (error) return <ErrorPanel message={error.message} />
  if (!data?.length) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-12 text-center">
        <p className="text-sm text-muted-foreground">No reports yet. Run an analysis to generate one.</p>
        <Button nativeButton={false} render={<Link href="/upload" />}>
          Upload a dataset
        </Button>
      </div>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {data.map((analysis) => (
        <li key={analysis.id}>
          <Card size="sm" className="transition-colors hover:ring-primary/35">
            <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/analysis/${analysis.id}`}
                    className="truncate font-medium underline-offset-4 hover:underline"
                  >
                    {analysis.dataset_name}
                  </Link>
                  <VerdictBadge verdict={analysis.verdict} />
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatDate(analysis.created_at)} · {formatNumber(analysis.row_count)} rows · {analysis.group_count}{' '}
                  groups by <span className="font-mono text-xs">{analysis.group_column}</span> · fairness ratio{' '}
                  <span
                    className={cn(
                      'font-mono',
                      analysis.verdict === 'potential_bias' ? 'text-destructive' : 'text-success',
                    )}
                  >
                    {formatRatio(analysis.disparate_impact_ratio)}
                  </span>
                </p>
              </div>
              <ReportDownloads analysisId={analysis.id} datasetName={analysis.dataset_name} size="sm" />
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  )
}
