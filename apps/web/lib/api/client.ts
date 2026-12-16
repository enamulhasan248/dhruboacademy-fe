import { ApiError, type ApiErrorBody } from './errors'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type QueryValue = string | number | boolean | null | undefined
export type Query = Record<string, QueryValue>

export interface TransportRequest {
  method: HttpMethod
  path: string
  query: URLSearchParams
  body?: unknown
  headers: Record<string, string>
}
export interface TransportResponse {
  status: number
  body: unknown
}
export type Transport = (req: TransportRequest) => Promise<TransportResponse>

export interface RequestOptions {
  method?: HttpMethod
  query?: Query
  body?: unknown
  /**
   * Payment-starting / refund routes (Arch §4 Concurrency). Create it once per user action with
   * `newIdempotencyKey()` and reuse it for repeats (double click, retry), so the API returns the first result.
   */
  idempotencyKey?: string
  signal?: AbortSignal
}

// ---- Access token: memory only (Arch §5); refresh token is an httpOnly cookie. ----
// Browser-only: module state on the server is shared by every request, so a token there would leak
// between users. Server renders are always anonymous (public pages only).
const isBrowser = typeof window !== 'undefined'
let accessToken: string | null = null
const listeners = new Set<(token: string | null) => void>()
export const getAccessToken = () => accessToken
export function setAccessToken(token: string | null) {
  if (!isBrowser) return
  accessToken = token
  listeners.forEach((l) => l(token))
}
export function onAccessTokenChange(listener: (token: string | null) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const uuid = () => globalThis.crypto.randomUUID()
export const newIdempotencyKey = uuid

function toSearchParams(query?: Query) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  return params
}

function toApiError(status: number, body: unknown, requestId: string): ApiError {
  const b = body as Partial<ApiErrorBody> | null
  if (b && typeof b.code === 'string')
    return new ApiError(status, { requestId, ...b } as ApiErrorBody)
  return new ApiError(status, {
    code: status === 401 ? 'UNAUTHORIZED' : status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR',
    message: `HTTP ${status}`,
    requestId,
  })
}

const REFRESH_RETRY_MS = [500, 1500]

export function createApiClient(transport: Transport) {
  let refreshing: Promise<boolean> | null = null

  async function send<T>(path: string, opts: RequestOptions): Promise<T> {
    const requestId = uuid()
    const headers: Record<string, string> = { 'x-request-id': requestId }
    if (accessToken) headers.authorization = `Bearer ${accessToken}`
    if (opts.idempotencyKey) headers['idempotency-key'] = opts.idempotencyKey
    let res: TransportResponse
    try {
      res = await transport({
        method: opts.method ?? 'GET',
        path,
        query: toSearchParams(opts.query),
        body: opts.body,
        headers,
      })
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') throw e
      throw new ApiError(0, { code: 'NETWORK_ERROR', message: String(e), requestId })
    }
    if (res.status >= 200 && res.status < 300) return res.body as T
    throw toApiError(res.status, res.body, requestId)
  }

  /** Single-flight silent refresh; the custom header is the CSRF guard (Arch §6). */
  function refreshSession(): Promise<boolean> {
    refreshing ??= refreshWithRetry()
      .then((r) => (setAccessToken(r.accessToken), true))
      .catch(() => (setAccessToken(null), false))
      .finally(() => (refreshing = null))
    return refreshing
  }

  // A dropped connection or a 5xx says nothing about the session: retry before treating it as signed out
  // (otherwise one network blip on page load sends a signed-in user to the login page).
  async function refreshWithRetry(): Promise<{ accessToken: string }> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await send<{ accessToken: string }>('/auth/refresh', { method: 'POST', body: {} })
      } catch (e) {
        const transient = e instanceof ApiError && (e.status === 0 || e.status >= 500)
        if (!transient || attempt === REFRESH_RETRY_MS.length) throw e
        await new Promise((r) => setTimeout(r, REFRESH_RETRY_MS[attempt]))
      }
    }
  }

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    try {
      return await send<T>(path, opts)
    } catch (e) {
      // A 401 triggers one silent refresh, then one retry (Arch §5).
      const canRefresh = !path.startsWith('/auth/') && e instanceof ApiError && e.status === 401
      if (canRefresh && (await refreshSession())) return send<T>(path, opts)
      throw e
    }
  }

  return { request, refreshSession }
}

const liveTransport: Transport = async ({ method, path, query, body, headers }) => {
  const base =
    typeof window === 'undefined'
      ? process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL
      : process.env.NEXT_PUBLIC_API_URL
  const qs = query.size ? `?${query}` : ''
  const res = await fetch(`${base ?? '/api/v1'}${path}${qs}`, {
    method,
    headers: {
      ...headers,
      ...(body !== undefined && { 'content-type': 'application/json' }),
      ...(path === '/auth/refresh' && { 'x-requested-with': 'shikhi-web' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
    // page_leave is sent while the tab closes.
    keepalive: path.startsWith('/analytics/'),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

export const { request, refreshSession } = createApiClient(liveTransport)
