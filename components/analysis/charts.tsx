'use client'

import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ReferenceLine, XAxis, YAxis } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import type { FairnessAnalysis } from '@/lib/api/types'
import { formatPercent } from '@/lib/format'

const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']
const pct = (value: number) => `${Math.round(value * 100)}%`

export function RepresentationChart({ analysis }: { analysis: FairnessAnalysis }) {
  const data = analysis.groups.map((g, i) => ({ ...g, fill: palette[i % palette.length] }))
  const config = Object.fromEntries(
    analysis.groups.map((g, i) => [g.group, { label: g.group, color: palette[i % palette.length] }]),
  ) satisfies ChartConfig

  return (
    <Card>
      <CardHeader>
        <CardTitle>Group representation</CardTitle>
        <CardDescription>Share of rows by {analysis.group_column}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ChartContainer config={config} className="mx-auto aspect-square max-h-64 w-full">
          <PieChart accessibilityLayer>
            <ChartTooltip content={<ChartTooltipContent nameKey="group" hideLabel formatter={(v, n) => `${n}: ${pct(Number(v))}`} />} />
            <Pie data={data} dataKey="share" nameKey="group" innerRadius="55%" strokeWidth={2} stroke="var(--card)">
              {data.map((entry) => (
                <Cell key={entry.group} fill={entry.fill} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <ul className="flex flex-col gap-2 text-sm">
          {data.map((g) => (
            <li key={g.group} className="flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ background: g.fill }} aria-hidden="true" />
              <span className="flex-1">{g.group}</span>
              {g.small_sample ? <span className="text-xs font-medium text-warning-foreground">small sample</span> : null}
              <span className="font-mono text-muted-foreground tabular-nums">{g.count}</span>
              <span className="w-12 text-right font-mono tabular-nums">{formatPercent(g.share)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

const approvalConfig = { approval_rate: { label: 'Approval rate', color: 'var(--chart-1)' } } satisfies ChartConfig

export function ApprovalChart({ analysis }: { analysis: FairnessAnalysis }) {
  const reference = analysis.groups.find((g) => g.group === analysis.reference_group)
  const cutoff = reference ? reference.approval_rate * analysis.fairness_threshold : null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Approval rate by group</CardTitle>
        <CardDescription>
          Bars in red fall below {Math.round(analysis.fairness_threshold * 100)}% of the reference rate
          {cutoff != null ? ` (dashed line at ${pct(cutoff)})` : ''}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={approvalConfig} className="aspect-auto h-72 w-full">
          <BarChart accessibilityLayer data={analysis.groups} margin={{ top: 24, left: -12, right: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="group" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis tickFormatter={pct} domain={[0, 1]} tickLine={false} axisLine={false} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v) => `Approval rate: ${pct(Number(v))}`} />} />
            {cutoff != null ? <ReferenceLine y={cutoff} stroke="var(--foreground)" strokeDasharray="4 4" /> : null}
            <Bar dataKey="approval_rate" radius={6}>
              <LabelList dataKey="approval_rate" position="top" formatter={(v: unknown) => pct(Number(v))} className="fill-foreground font-mono text-xs" />
              {analysis.groups.map((g) => (
                <Cell
                  key={g.group}
                  fill={g.ratio_to_reference < analysis.fairness_threshold ? 'var(--destructive)' : 'var(--chart-1)'}
                  fillOpacity={g.small_sample ? 0.5 : 1}
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

const errorConfig = {
  false_positive_rate: { label: 'False positive rate', color: 'var(--chart-2)' },
  false_negative_rate: { label: 'False negative rate', color: 'var(--chart-3)' },
} satisfies ChartConfig

export function ErrorRateChart({ analysis }: { analysis: FairnessAnalysis }) {
  const hasErrors = analysis.groups.some((g) => g.false_positive_rate != null || g.false_negative_rate != null)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Error rate comparison</CardTitle>
        <CardDescription>
          False positives approve people who later had a bad outcome; false negatives reject people who would have
          succeeded.
          {analysis.max_error_rate_gap != null ? ` Largest gap: ${formatPercent(analysis.max_error_rate_gap)}.` : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hasErrors ? (
          <ChartContainer config={errorConfig} className="aspect-auto h-72 w-full">
            <BarChart accessibilityLayer data={analysis.groups} margin={{ top: 8, left: -12, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="group" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickFormatter={pct} tickLine={false} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v, n) => `${errorConfig[n as keyof typeof errorConfig]?.label ?? n}: ${pct(Number(v))}`} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="false_positive_rate" fill="var(--color-false_positive_rate)" radius={4} />
              <Bar dataKey="false_negative_rate" fill="var(--color-false_negative_rate)" radius={4} />
            </BarChart>
          </ChartContainer>
        ) : (
          <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            The backend did not return error rates for this dataset.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
