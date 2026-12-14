'use client'

import useSWR from 'swr'
import { api } from '@/lib/api/client'

export function useHealth() {
  return useSWR('health', () => api.health(), { refreshInterval: 30_000, shouldRetryOnError: false })
}

export function useStats() {
  return useSWR('stats', () => api.getStats())
}

export function useAnalyses() {
  return useSWR('analyses', () => api.listAnalyses())
}

export function useAnalysis(id: string) {
  return useSWR(['analysis', id], () => api.getAnalysis(id))
}
