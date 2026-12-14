'use client'

import { useHealth } from '@/hooks/use-fairlens'
import { isDemoMode } from '@/lib/api/config'
import { cn } from '@/lib/utils'

export function BackendStatus({ compact = false }: { compact?: boolean }) {
  const { data, error, isLoading } = useHealth()

  const state = isDemoMode ? 'demo' : isLoading ? 'checking' : error || !data ? 'offline' : 'online'
  const label = {
    demo: 'Demo mode',
    checking: 'Checking backend…',
    offline: 'Backend unreachable',
    online: 'Backend connected',
  }[state]
  const dot = {
    demo: 'bg-warning',
    checking: 'bg-muted-foreground',
    offline: 'bg-destructive',
    online: 'bg-success',
  }[state]

  if (compact) {
    return (
      <span className="flex items-center gap-1.5 rounded-full border border-border bg-card/80 px-2.5 py-1 text-xs font-medium backdrop-blur" role="status">
        <span className={cn('size-2 rounded-full', dot)} aria-hidden="true" />
        {label}
      </span>
    )
  }

  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-card/70 p-3.5 shadow-sm backdrop-blur" role="status">
      <span className="flex items-center gap-2 text-sm font-medium text-foreground">
        <span className={cn('size-2 rounded-full', dot)} aria-hidden="true" />
        {label}
      </span>
      <span className="text-xs leading-relaxed text-muted-foreground">
        {isDemoMode
          ? 'Showing sample results. Set NEXT_PUBLIC_FAIRLENS_API_URL to connect your FastAPI service.'
          : 'Python FastAPI analysis engine'}
        {data?.version ? ` · v${data.version}` : ''}
      </span>
    </div>
  )
}
