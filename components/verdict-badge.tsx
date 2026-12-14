import { CircleAlert, CircleCheck, CircleHelp } from 'lucide-react'
import type { Verdict } from '@/lib/api/types'
import { verdictLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

const styles: Record<Verdict, string> = {
  fair: 'bg-success/10 text-success border-success/20',
  potential_bias: 'bg-destructive/10 text-destructive border-destructive/20',
  insufficient_data: 'bg-warning/15 text-warning-foreground border-warning/30',
}

const icons = { fair: CircleCheck, potential_bias: CircleAlert, insufficient_data: CircleHelp }

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const Icon = icons[verdict]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        styles[verdict],
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {verdictLabel[verdict]}
    </span>
  )
}
