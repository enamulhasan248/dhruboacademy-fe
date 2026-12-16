import type { ErrorCode } from './error-codes'

/** Error body every API route returns (Arch §4 Errors). */
export interface ApiErrorBody {
  code: string
  message: string
  details?: unknown
  requestId?: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: ErrorCode | (string & {})
  readonly details?: unknown
  readonly requestId?: string

  constructor(status: number, body: ApiErrorBody) {
    super(body.message || body.code)
    this.name = 'ApiError'
    this.status = status
    this.code = body.code
    this.details = body.details
    this.requestId = body.requestId
  }

  toJSON(): ApiErrorBody {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
      requestId: this.requestId,
    }
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError

/** Field errors in `details` (validation): `{ fields: { email: 'EMAIL_TAKEN' } }`. */
export function fieldErrors(e: unknown): Record<string, string> {
  if (!isApiError(e)) return {}
  const fields = (e.details as { fields?: unknown } | undefined)?.fields
  return fields && typeof fields === 'object' ? (fields as Record<string, string>) : {}
}
