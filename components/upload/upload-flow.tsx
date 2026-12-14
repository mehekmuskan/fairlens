'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Papa from 'papaparse'
import { useSWRConfig } from 'swr'
import { ArrowRight, LoaderCircle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dropzone } from '@/components/upload/dropzone'
import { FieldSelect } from '@/components/upload/field-select'
import { PreviewTable } from '@/components/upload/preview-table'
import { api } from '@/lib/api/client'
import { isDemoMode } from '@/lib/api/config'
import { demoAnalyses } from '@/lib/api/demo-data'

const PREVIEW_ROWS = 50
const NONE_INTERSECTIONAL = 'None (single attribute)'

interface Preview {
  columns: string[]
  rows: Record<string, string>[]
}

export function UploadFlow() {
  const router = useRouter()
  const { mutate } = useSWRConfig()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [groupColumn, setGroupColumn] = useState('')
  const [decisionColumn, setDecisionColumn] = useState('')
  const [outcomeColumn, setOutcomeColumn] = useState('')
  const [positiveDecision, setPositiveDecision] = useState('')
  const [positiveOutcome, setPositiveOutcome] = useState('')
  const [intersectionalColumn, setIntersectionalColumn] = useState('')

  function reset() {
    setFile(null)
    setPreview(null)
    setError(null)
    setGroupColumn('')
    setDecisionColumn('')
    setOutcomeColumn('')
    setPositiveDecision('')
    setPositiveOutcome('')
    setIntersectionalColumn('')
  }

  function handleFile(next: File) {
    reset()
    Papa.parse<Record<string, string>>(next, {
      header: true,
      preview: PREVIEW_ROWS,
      skipEmptyLines: true,
      complete: (result) => {
        const columns = (result.meta.fields ?? []).filter(Boolean)
        if (columns.length < 3) {
          setError('FairLens needs at least three columns: a group, a decision and an actual outcome.')
          return
        }
        setFile(next)
        setPreview({ columns, rows: result.data })
      },
      error: () => setError('We could not read that file. Check that it is a valid, comma-separated CSV.'),
    })
  }

  const distinctValues = (column: string) =>
    column && preview ? [...new Set(preview.rows.map((row) => row[column]).filter((v) => v != null && v !== ''))].slice(0, 50) : []

  const decisionValues = useMemo(() => distinctValues(decisionColumn), [decisionColumn, preview])
  const outcomeValues = useMemo(() => distinctValues(outcomeColumn), [outcomeColumn, preview])

  const intersectionalOptions = useMemo(() => {
    if (!preview) return []
    const used = new Set([groupColumn, decisionColumn, outcomeColumn].filter(Boolean))
    return [NONE_INTERSECTIONAL, ...preview.columns.filter((col) => !used.has(col))]
  }, [preview, groupColumn, decisionColumn, outcomeColumn])

  const selected = [groupColumn, decisionColumn, outcomeColumn, intersectionalColumn].filter(Boolean)
  const duplicateColumns = new Set(selected).size !== selected.length
  const ready =
    file && groupColumn && decisionColumn && outcomeColumn && positiveDecision && positiveOutcome && !duplicateColumns

  const highlighted: Record<string, string> = {}
  if (groupColumn) highlighted[groupColumn] = 'Group'
  if (decisionColumn) highlighted[decisionColumn] = 'Decision'
  if (outcomeColumn) highlighted[outcomeColumn] = 'Actual outcome'
  if (intersectionalColumn) highlighted[intersectionalColumn] = 'Intersectional'

  async function submit() {
    if (!ready || !file) return
    setSubmitting(true)
    setError(null)
    try {
      const analysis = await api.createAnalysis(file, {
        group_column: groupColumn,
        decision_column: decisionColumn,
        outcome_column: outcomeColumn,
        positive_decision: positiveDecision,
        positive_outcome: positiveOutcome,
        ...(intersectionalColumn ? { intersectional_column: intersectionalColumn } : {}),
      })
      await Promise.all([mutate('analyses'), mutate('stats')])
      router.push(`/analysis/${analysis.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The analysis failed.')
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Upload dataset</CardTitle>
          <CardDescription>
            One row per decision. The file is previewed locally and sent to the Python backend only when you run the
            analysis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Dropzone file={file} onFile={handleFile} onClear={reset} onError={setError} />
        </CardContent>
      </Card>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>
            {error}
            {isDemoMode ? (
              <Link href={`/analysis/${demoAnalyses[0].id}`} className="mt-1 block font-medium underline underline-offset-4">
                View a sample analysis instead
              </Link>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {preview ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>2. Map your columns</CardTitle>
              <CardDescription>Tell FairLens what each column means. Selected columns are highlighted below.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <div className="grid gap-5 md:grid-cols-3">
                <FieldSelect
                  label="Demographic group"
                  hint="The attribute to compare, e.g. gender, age band or ethnicity."
                  value={groupColumn}
                  options={preview.columns}
                  placeholder="Choose column"
                  onChange={(value) => {
                    setGroupColumn(value)
                    if (intersectionalColumn === value) setIntersectionalColumn('')
                  }}
                />
                <FieldSelect
                  label="Decision"
                  hint="What the system decided, e.g. approved / rejected."
                  value={decisionColumn}
                  options={preview.columns}
                  placeholder="Choose column"
                  onChange={(value) => {
                    setDecisionColumn(value)
                    setPositiveDecision('')
                    if (intersectionalColumn === value) setIntersectionalColumn('')
                  }}
                />
                <FieldSelect
                  label="Actual outcome"
                  hint="What really happened, e.g. repaid, performed well."
                  value={outcomeColumn}
                  options={preview.columns}
                  placeholder="Choose column"
                  onChange={(value) => {
                    setOutcomeColumn(value)
                    setPositiveOutcome('')
                    if (intersectionalColumn === value) setIntersectionalColumn('')
                  }}
                />
              </div>
              <div className="grid gap-5 md:grid-cols-3">
                <FieldSelect
                  label="Intersectional column (optional)"
                  hint="Second demographic attribute, e.g. region when primary group is gender."
                  value={intersectionalColumn || NONE_INTERSECTIONAL}
                  options={intersectionalOptions}
                  placeholder="Optional second attribute"
                  onChange={(value) => setIntersectionalColumn(value === NONE_INTERSECTIONAL ? '' : value)}
                />
                <FieldSelect
                  label="Favorable decision value"
                  hint="Which value means a positive decision."
                  value={positiveDecision}
                  options={decisionValues}
                  placeholder={decisionColumn ? 'Choose value' : 'Pick a decision column first'}
                  disabled={!decisionColumn}
                  onChange={setPositiveDecision}
                />
                <FieldSelect
                  label="Favorable outcome value"
                  hint="Which value means a positive real outcome."
                  value={positiveOutcome}
                  options={outcomeValues}
                  placeholder={outcomeColumn ? 'Choose value' : 'Pick an outcome column first'}
                  disabled={!outcomeColumn}
                  onChange={setPositiveOutcome}
                />
              </div>
              {duplicateColumns ? (
                <p className="text-sm text-destructive" role="alert">
                  Each role needs a different column.
                </p>
              ) : null}
              <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  All fairness metrics are calculated by the FastAPI backend.
                </p>
                <Button
                  size="lg"
                  disabled={!ready || submitting}
                  onClick={submit}
                  className="bg-gradient-to-r from-[#8B5CF6] to-[#A855F7] text-white shadow-lg shadow-primary/25 hover:opacity-95"
                >
                  {submitting ? (
                    <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />
                  ) : null}
                  {submitting ? 'Analyzing…' : 'Run fairness analysis'}
                  {!submitting ? <ArrowRight data-icon="inline-end" aria-hidden="true" /> : null}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Dataset preview</CardTitle>
              <CardDescription>
                First {preview.rows.length} rows · {preview.columns.length} columns
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PreviewTable columns={preview.columns} rows={preview.rows} highlighted={highlighted} />
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
