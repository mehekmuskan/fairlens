import type { Verdict } from './api/types'

export const formatPercent = (value: number | null | undefined, digits = 0) =>
  value == null ? '—' : `${(value * 100).toFixed(digits)}%`

export const formatRatio = (value: number) => value.toFixed(2)

export const formatNumber = (value: number) => new Intl.NumberFormat('en-US').format(value)

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso))

export const verdictLabel: Record<Verdict, string> = {
  fair: 'Within threshold',
  potential_bias: 'Potential bias',
  insufficient_data: 'Insufficient data',
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
