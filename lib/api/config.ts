export const API_BASE_URL = (process.env.NEXT_PUBLIC_FAIRLENS_API_URL ?? '').trim().replace(/\/+$/, '')

export const isDemoMode = process.env.NEXT_PUBLIC_FAIRLENS_DEMO_MODE === 'true'

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
