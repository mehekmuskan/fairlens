import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { FairnessAnalysis } from '@/lib/api/types'

export function Explanations({ analysis }: { analysis: FairnessAnalysis }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>In plain English</CardTitle>
        <CardDescription>A summary you can share with non-technical stakeholders.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {analysis.explanations.map((item) => (
          <div
            key={item.title}
            className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/50 p-4 border-l-2 border-l-primary/70"
          >
            <h3 className="font-medium text-foreground">{item.title}</h3>
            <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{item.body}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
