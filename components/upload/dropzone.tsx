'use client'

import { useId, useRef, useState } from 'react'
import { FileSpreadsheet, UploadCloud, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MAX_UPLOAD_BYTES } from '@/lib/api/config'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

export function Dropzone({
  file,
  onFile,
  onClear,
  onError,
}: {
  file: File | null
  onFile: (file: File) => void
  onClear: () => void
  onError: (message: string) => void
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  function accept(candidate: File | undefined) {
    if (!candidate) return
    if (!candidate.name.toLowerCase().endsWith('.csv')) {
      onError('Please choose a .csv file.')
      return
    }
    if (candidate.size > MAX_UPLOAD_BYTES) {
      onError('That file is larger than 50 MB.')
      return
    }
    onFile(candidate)
  }

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-primary/25 bg-secondary/80 p-4 shadow-sm transition-colors">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#A855F7] text-white shadow-md shadow-primary/25">
          <FileSpreadsheet className="size-5" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium text-foreground">{file.name}</span>
          <span className="text-sm text-muted-foreground">{formatNumber(Math.max(1, Math.round(file.size / 1024)))} KB</span>
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            onClear()
            if (inputRef.current) inputRef.current.value = ''
          }}
          aria-label="Remove file"
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    )
  }

  return (
    <label
      htmlFor={inputId}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        accept(event.dataTransfer.files[0])
      }}
      className={cn(
        'group flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-primary/25 bg-secondary/40 px-6 py-12 text-center transition-all duration-200 hover:border-primary/60 hover:bg-primary/5 hover:shadow-[0_0_30px_-10px_rgba(139,92,246,0.35)] has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
        dragging && 'border-primary bg-primary/10 shadow-[0_0_36px_-8px_rgba(139,92,246,0.45)]',
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-105">
        <UploadCloud className="size-6" aria-hidden="true" />
      </span>
      <span className="flex flex-col gap-1">
        <span className="font-medium">Drag and drop your CSV here</span>
        <span className="text-sm text-muted-foreground">or click to browse · up to 50 MB</span>
      </span>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        onChange={(event) => accept(event.target.files?.[0])}
      />
    </label>
  )
}
