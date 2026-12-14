'use client'

import { useState } from 'react'
import { Download, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api/client'
import type { ReportFormat } from '@/lib/api/types'
import { saveBlob } from '@/lib/format'

const formats: ReportFormat[] = ['csv', 'json', 'pdf']

export function ReportDownloads({
  analysisId,
  datasetName,
  size = 'default',
}: {
  analysisId: string
  datasetName: string
  size?: 'default' | 'sm'
}) {
  const [pending, setPending] = useState<ReportFormat | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function download(format: ReportFormat) {
    setPending(format)
    setError(null)
    try {
      const blob = await api.downloadReport(analysisId, format)
      const base = datasetName.replace(/\.csv$/i, '')
      saveBlob(blob, `fairlens-${base}.${format}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed')
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap gap-2">
        {formats.map((format) => (
          <Button
            key={format}
            variant="outline"
            size={size}
            disabled={pending !== null}
            onClick={() => download(format)}
            aria-label={`Download ${format.toUpperCase()} report for ${datasetName}`}
          >
            {pending === format ? (
              <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />
            ) : (
              <Download data-icon="inline-start" aria-hidden="true" />
            )}
            {format.toUpperCase()}
          </Button>
        ))}
      </div>
      {error ? (
        <p className="max-w-xs text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
