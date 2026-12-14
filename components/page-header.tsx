export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-border bg-gradient-to-b from-[#19161F]/80 to-transparent px-4 py-6 sm:flex-row sm:items-end sm:justify-between md:px-8 md:py-8">
      <div className="flex max-w-2xl flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-balance text-foreground md:text-3xl">{title}</h1>
        {description ? <p className="leading-relaxed text-pretty text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}
