import Link from 'next/link'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const steps = [
  { title: 'Upload a CSV', body: 'One row per decision, with a group column, the decision made, and what actually happened.' },
  { title: 'Map your columns', body: 'Tell FairLens which column is the demographic group, the decision, and the true outcome.' },
  { title: 'Read the findings', body: 'The Python engine compares approval and error rates across groups and explains the result.' },
]

export function WorkflowCard() {
  return (
    <Card className="border border-primary/20 bg-card/85 shadow-lg shadow-black/25 backdrop-blur-md">
      <CardHeader>
        <CardTitle>Run a fairness check</CardTitle>
        <CardDescription>Three steps from raw decisions to a shareable report.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <ol className="flex flex-col gap-4">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#A855F7] font-mono text-xs text-white shadow-sm shadow-primary/30">
                {index + 1}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">{step.title}</span>
                <span className="text-sm leading-relaxed text-muted-foreground">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
        <Button
          size="lg"
          nativeButton={false}
          render={<Link href="/upload" />}
          className="bg-gradient-to-r from-[#8B5CF6] to-[#A855F7] text-white shadow-lg shadow-primary/25 hover:opacity-95"
        >
          <Upload data-icon="inline-start" aria-hidden="true" />
          Start new analysis
        </Button>
      </CardContent>
    </Card>
  )
}
