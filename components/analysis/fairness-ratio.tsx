import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { VerdictBadge } from '@/components/verdict-badge'
import type { FairnessAnalysis } from '@/lib/api/types'
import { formatRatio } from '@/lib/format'
import { cn } from '@/lib/utils'

export function FairnessRatio({ analysis }: { analysis: FairnessAnalysis }) {
  const ratio = analysis.disparate_impact_ratio
  const threshold = analysis.fairness_threshold
  const passing = ratio >= threshold
  const position = Math.min(Math.max(ratio, 0), 1.2) / 1.2
  const thresholdPosition = threshold / 1.2
  const lowest = [...analysis.groups].sort((a, b) => a.ratio_to_reference - b.ratio_to_reference)[0]

  return (
    <Card className={cn('ring-2', passing ? 'ring-success/30' : 'ring-destructive/30')}>
      <CardHeader>
        <CardTitle>Fairness ratio</CardTitle>
        <CardDescription>Lowest group selection rate ÷ reference group ({analysis.reference_group})</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <span className={cn('font-mono text-6xl font-medium tabular-nums', passing ? 'text-success' : 'text-destructive')}>
            {formatRatio(ratio)}
          </span>
          <VerdictBadge verdict={analysis.verdict} className="mb-2 px-3 py-1 text-sm" />
        </div>

        <div className="flex flex-col gap-2">
          <div
            className="relative h-3 rounded-full bg-muted"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={1.2}
            aria-valuenow={ratio}
            aria-label={`Fairness ratio ${formatRatio(ratio)}, threshold ${formatRatio(threshold)}`}
          >
            <div
              className="absolute inset-y-0 left-0 rounded-l-full bg-destructive/25"
              style={{ width: `${thresholdPosition * 100}%` }}
            />
            <div
              className="absolute inset-y-0 rounded-r-full bg-success/25"
              style={{ left: `${thresholdPosition * 100}%`, right: 0 }}
            />
            <div
              className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-card bg-foreground shadow"
              style={{ left: `${position * 100}%` }}
            />
          </div>
          <div className="relative h-4 font-mono text-xs text-muted-foreground">
            <span className="absolute left-0">0.00</span>
            <span className="absolute -translate-x-1/2" style={{ left: `${thresholdPosition * 100}%` }}>
              {formatRatio(threshold)} threshold
            </span>
            <span className="absolute right-0">1.20</span>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
          {passing
            ? `Every group is selected at ${Math.round(ratio * 100)}% or more of the reference rate, above the ${Math.round(threshold * 100)}% rule.`
            : `${lowest?.group ?? 'One group'} is selected at only ${Math.round(ratio * 100)}% of the reference rate — below the ${Math.round(threshold * 100)}% rule.`}
        </p>
      </CardContent>
    </Card>
  )
}
