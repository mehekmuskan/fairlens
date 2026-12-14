import { CircleAlert, LoaderCircle } from 'lucide-react'

export function LoadingPanel({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-10 text-sm text-muted-foreground" role="status">
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      {label}
    </div>
  )
}

export function ErrorPanel({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/20 bg-destructive/5 p-10 text-center" role="alert">
      <CircleAlert className="size-5 text-destructive" aria-hidden="true" />
      <p className="max-w-md text-sm leading-relaxed text-pretty">{message}</p>
      {action}
    </div>
  )
}
