import { FlaskConical } from 'lucide-react'
import { isDemoMode } from '@/lib/api/config'

export function DemoNotice() {
  if (!isDemoMode) return null
  return (
    <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-foreground">
      <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-medium">You&apos;re viewing sample results.</span> Demo mode is enabled via{' '}
        <code className="font-mono text-xs">NEXT_PUBLIC_FAIRLENS_DEMO_MODE=true</code>, so FairLens is showing
        precomputed responses. Disable it to connect to the Python FastAPI service.
      </p>
    </div>
  )
}
