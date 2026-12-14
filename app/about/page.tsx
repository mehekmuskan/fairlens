import type { Metadata } from 'next'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const metadata: Metadata = { title: 'About FairLens' }

const metrics = [
  {
    title: 'Selection (approval) rate',
    body: 'The share of each group that received the favorable decision. Large differences between groups are the first sign of unequal treatment.',
  },
  {
    title: 'Fairness ratio',
    body: 'Also called disparate impact: the lowest group’s approval rate divided by the reference group’s. Below 0.80 fails the widely used four-fifths rule.',
  },
  {
    title: 'Error rates',
    body: 'Comparing decisions with real outcomes. False positives approve people who later failed; false negatives reject people who would have succeeded.',
  },
  {
    title: 'Sample size',
    body: 'Rates for very small groups swing wildly by chance. FairLens flags them so a single outlier is not mistaken for systemic bias — or fairness.',
  },
]

const limits = [
  'A passing ratio does not prove a system is fair; it shows one measurable symptom is absent.',
  'Results depend on how groups are defined and on the quality of the outcome labels.',
  'Different fairness definitions can conflict. Choose the ones that match the real-world harm you care about.',
  'Use FairLens to start a review with domain experts and affected people, not to end one.',
]

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="About FairLens"
        description="FairLens helps teams check whether automated decisions — loans, hiring screens, insurance, admissions — treat demographic groups differently."
      />
      <div className="flex w-full max-w-5xl flex-col gap-10 px-4 py-8 md:px-8">
        <section aria-labelledby="metrics-heading" className="flex flex-col gap-4">
          <h2 id="metrics-heading" className="text-xl font-semibold">
            What FairLens measures
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {metrics.map((metric) => (
              <Card key={metric.title}>
                <CardHeader>
                  <CardTitle>{metric.title}</CardTitle>
                  <CardDescription className="leading-relaxed">{metric.body}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="arch-heading" className="flex flex-col gap-4">
          <h2 id="arch-heading" className="text-xl font-semibold">
            How it&apos;s built
          </h2>
          <Card>
            <CardContent className="grid gap-6 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <h3 className="font-medium">Frontend</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Next.js, React, TypeScript, Tailwind CSS, shadcn/ui and Recharts. The browser only previews your CSV and
                  renders results — it performs no fairness calculations.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <h3 className="font-medium">Analysis engine</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  An independently hosted Python FastAPI service computes every metric, warning and explanation, and
                  generates downloadable reports. Its URL is set with{' '}
                  <code className="font-mono text-xs">NEXT_PUBLIC_FAIRLENS_API_URL</code>.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <section aria-labelledby="limits-heading" className="flex flex-col gap-4">
          <h2 id="limits-heading" className="text-xl font-semibold">
            Limits to keep in mind
          </h2>
          <ul className="flex flex-col gap-3">
            {limits.map((limit) => (
              <li key={limit} className="flex gap-3 leading-relaxed text-muted-foreground">
                <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                {limit}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
