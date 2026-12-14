import { CircleAlert, TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictBadge } from '@/components/verdict-badge'
import type { FairnessAnalysis, Verdict } from '@/lib/api/types'
import { formatNumber, formatPercent, formatRatio } from '@/lib/format'
import { cn } from '@/lib/utils'

export function IntersectionalTable({ analysis }: { analysis: FairnessAnalysis }) {
  const intersectional = analysis.intersectional
  if (!intersectional || intersectional.groups.length === 0) {
    return null
  }

  const reliableCount = intersectional.groups.filter((g) => !g.small_sample).length
  const insufficientData = intersectional.disparate_impact_ratio == null || reliableCount < 2
  const verdict: Verdict = insufficientData
    ? 'insufficient_data'
    : intersectional.disparate_impact_ratio! < analysis.fairness_threshold
      ? 'potential_bias'
      : 'fair'

  const attributeLabel = intersectional.columns.join(' × ')

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <CardTitle>Intersectional Analysis</CardTitle>
            <CardDescription>
              Combined subgroups across {attributeLabel}. Groups with fewer than {analysis.min_sample_size} rows are
              marked as small samples.
              {intersectional.reference_group ? ` Reference subgroup: ${intersectional.reference_group}.` : ''}
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            {intersectional.disparate_impact_ratio != null ? (
              <span
                className={cn(
                  'font-mono text-lg font-medium tabular-nums',
                  verdict === 'potential_bias' ? 'text-destructive' : 'text-success',
                )}
              >
                {formatRatio(intersectional.disparate_impact_ratio)}
              </span>
            ) : null}
            <VerdictBadge verdict={verdict} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {insufficientData ? (
          <Alert>
            <CircleAlert className="size-4" aria-hidden="true" />
            <AlertTitle>Insufficient data for reliable intersectional comparison</AlertTitle>
            <AlertDescription>
              Fewer than two combined subgroups have at least {analysis.min_sample_size} rows, so an overall
              intersectional fairness ratio cannot be reliably established. Treat the subgroup rates below as
              exploratory only.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subgroup</TableHead>
                <TableHead className="text-right">Rows</TableHead>
                <TableHead className="text-right">Approval</TableHead>
                <TableHead className="text-right">Ratio</TableHead>
                <TableHead className="text-right">Error</TableHead>
                <TableHead className="text-right">FPR</TableHead>
                <TableHead className="text-right">FNR</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="font-mono text-sm tabular-nums">
              {intersectional.groups.map((g) => {
                const failing = g.ratio_to_reference != null && g.ratio_to_reference < analysis.fairness_threshold
                return (
                  <TableRow key={g.group} className="transition-colors hover:bg-white/[0.03]">
                    <TableCell className="font-sans font-medium">
                      <span className="flex flex-wrap items-center gap-2">
                        {g.group}
                        {g.group === intersectional.reference_group ? (
                          <span className="rounded-md border border-primary/25 bg-primary/15 px-1.5 py-0.5 text-[11px] font-normal text-foreground">
                            reference
                          </span>
                        ) : null}
                        {g.small_sample ? (
                          <span className="flex items-center gap-1 rounded-md border border-warning/30 bg-warning/15 px-1.5 py-0.5 text-[11px] font-normal text-warning-foreground">
                            <TriangleAlert className="size-3" aria-hidden="true" />
                            small sample
                          </span>
                        ) : null}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">{formatNumber(g.count)}</TableCell>
                    <TableCell className="text-right">{formatPercent(g.approval_rate)}</TableCell>
                    <TableCell
                      className={cn(
                        'text-right font-medium',
                        g.ratio_to_reference == null
                          ? 'text-muted-foreground'
                          : failing
                            ? 'text-destructive'
                            : 'text-success',
                      )}
                    >
                      {g.ratio_to_reference != null ? formatRatio(g.ratio_to_reference) : '—'}
                    </TableCell>
                    <TableCell className="text-right">{formatPercent(g.error_rate)}</TableCell>
                    <TableCell className="text-right">{formatPercent(g.false_positive_rate)}</TableCell>
                    <TableCell className="text-right">{formatPercent(g.false_negative_rate)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
