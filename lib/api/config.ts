export const API_BASE_URL = (process.env.NEXT_PUBLIC_FAIRLENS_API_URL ?? '').trim().replace(/\/+$/, '')

export const isDemoMode = API_BASE_URL === ''

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024
