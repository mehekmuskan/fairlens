import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react'
import type { AnalysisWarning, FairnessAnalysis } from '@/lib/api/types'
import { cn } from '@/lib/utils'

const tone: Record<AnalysisWarning['level'], { className: string; icon: typeof CircleAlert; label: string }> = {
  critical: {
    className: 'border-destructive/30 bg-destructive/10 shadow-sm [&_svg]:text-destructive',
    icon: CircleAlert,
    label: 'Bias warning',
  },
  warning: {
    className: 'border-warning/35 bg-warning/10 shadow-sm [&_svg]:text-warning',
    icon: TriangleAlert,
    label: 'Caution',
  },
  info: {
    className: 'border-primary/30 bg-primary/10 shadow-sm [&_svg]:text-primary',
    icon: CircleCheck,
    label: 'Notice',
  },
}

export function WarningsList({ analysis }: { analysis: FairnessAnalysis }) {
  if (!analysis.warnings.length) return null
  return (
    <section aria-labelledby="warnings-heading" className="flex flex-col gap-3">
      <h2 id="warnings-heading" className="text-lg font-semibold">
        Warnings
      </h2>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {analysis.warnings.map((warning) => {
          const { className, icon: Icon, label } = tone[warning.level]
          return (
            <li key={warning.title} className={cn('flex gap-3 rounded-xl border p-4', className)}>
              <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</span>
                <span className="font-medium">{warning.title}</span>
                <span className="text-sm leading-relaxed text-muted-foreground">{warning.message}</span>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
