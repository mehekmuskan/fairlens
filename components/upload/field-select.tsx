'use client'

import { useId } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export function FieldSelect({
  label,
  hint,
  value,
  options,
  placeholder,
  disabled,
  onChange,
}: {
  label: string
  hint: string
  value: string
  options: string[]
  placeholder: string
  disabled?: boolean
  onChange: (value: string) => void
}) {
  const labelId = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm font-medium">
        {label}
      </span>
      <Select value={value || null} onValueChange={(next) => onChange((next as string | null) ?? '')} disabled={disabled}>
        <SelectTrigger className="w-full" aria-labelledby={labelId}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span>
    </div>
  )
}
