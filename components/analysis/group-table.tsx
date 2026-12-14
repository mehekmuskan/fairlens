import { TriangleAlert } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { FairnessAnalysis } from '@/lib/api/types'
import { formatNumber, formatPercent, formatRatio } from '@/lib/format'
import { cn } from '@/lib/utils'

export function GroupTable({ analysis }: { analysis: FairnessAnalysis }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Group metrics</CardTitle>
        <CardDescription>
          Groups with fewer than {analysis.min_sample_size} rows are marked as small samples.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Group</TableHead>
              <TableHead className="text-right">Rows</TableHead>
              <TableHead className="text-right">Approval</TableHead>
              <TableHead className="text-right">Ratio</TableHead>
              <TableHead className="text-right">Error</TableHead>
              <TableHead className="text-right">FPR</TableHead>
              <TableHead className="text-right">FNR</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="font-mono text-sm tabular-nums">
            {analysis.groups.map((g) => {
              const failing = g.ratio_to_reference < analysis.fairness_threshold
              return (
                <TableRow key={g.group} className="transition-colors hover:bg-white/[0.03]">
                  <TableCell className="font-sans font-medium">
                    <span className="flex flex-wrap items-center gap-2">
                      {g.group}
                      {g.group === analysis.reference_group ? (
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
                  <TableCell className={cn('text-right font-medium', failing ? 'text-destructive' : 'text-success')}>
                    {formatRatio(g.ratio_to_reference)}
                  </TableCell>
                  <TableCell className="text-right">{formatPercent(g.error_rate)}</TableCell>
                  <TableCell className="text-right">{formatPercent(g.false_positive_rate)}</TableCell>
                  <TableCell className="text-right">{formatPercent(g.false_negative_rate)}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
