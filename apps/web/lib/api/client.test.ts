import {
  createApiClient,
  getAccessToken,
  newIdempotencyKey,
  setAccessToken,
  type Transport,
  type TransportRequest,
} from './client'
import { ApiError } from './errors'

function fakeTransport(handler: (req: TransportRequest) => { status: number; body: unknown }) {
  const calls: TransportRequest[] = []
  const transport: Transport = async (req) => (calls.push(req), handler(req))
  return { transport, calls }
}

beforeEach(() => setAccessToken(null))

it('sends query, auth, request id and idempotency key', async () => {
  setAccessToken('t1')
  const { transport, calls } = fakeTransport(() => ({ status: 200, body: { ok: true } }))
  const { request } = createApiClient(transport)
  await expect(
    request('/orders', {
      method: 'POST',
      query: { a: 1, b: undefined, c: '' },
      idempotencyKey: 'k1',
    }),
  ).resolves.toEqual({ ok: true })
  expect(calls[0].query.toString()).toBe('a=1')
  expect(calls[0].headers.authorization).toBe('Bearer t1')
  expect(calls[0].headers['x-request-id']).toBeTruthy()
  expect(calls[0].headers['idempotency-key']).toBe('k1')
})

it('keeps the same idempotency key on the retry after a refresh', async () => {
  setAccessToken('old')
  const { transport, calls } = fakeTransport((req) => {
    if (req.path === '/auth/refresh') return { status: 200, body: { accessToken: 'new' } }
    return req.headers.authorization === 'Bearer new'
      ? { status: 200, body: 'paid' }
      : { status: 401, body: { code: 'UNAUTHORIZED', message: '' } }
  })
  const key = newIdempotencyKey()
  await createApiClient(transport).request('/orders/1/pay', { method: 'POST', idempotencyKey: key })
  const keys = calls
    .filter((c) => c.path === '/orders/1/pay')
    .map((c) => c.headers['idempotency-key'])
  expect(keys).toEqual([key, key])
})

it('maps error bodies to ApiError with code and status', async () => {
  const { transport } = fakeTransport(() => ({
    status: 409,
    body: { code: 'COUPON_EXHAUSTED', message: 'gone' },
  }))
  const err = await createApiClient(transport)
    .request('/coupons/check')
    .catch((e) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect(err).toMatchObject({ status: 409, code: 'COUPON_EXHAUSTED' })
})

it('refreshes once on 401 then retries with the new token', async () => {
  setAccessToken('old')
  const { transport, calls } = fakeTransport((req) => {
    if (req.path === '/auth/refresh') return { status: 200, body: { accessToken: 'new' } }
    return req.headers.authorization === 'Bearer new'
      ? { status: 200, body: 'data' }
      : { status: 401, body: { code: 'UNAUTHORIZED', message: '' } }
  })
  const { request } = createApiClient(transport)
  const [a, b] = await Promise.all([request('/me/courses'), request('/me/orders')])
  expect([a, b]).toEqual(['data', 'data'])
  expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1) // single-flight
  expect(getAccessToken()).toBe('new')
})

it('clears the session when refresh fails and surfaces the 401', async () => {
  setAccessToken('old')
  const { transport, calls } = fakeTransport(() => ({
    status: 401,
    body: { code: 'UNAUTHORIZED', message: '' },
  }))
  const err = await createApiClient(transport)
    .request('/me/courses')
    .catch((e) => e)
  expect(err).toMatchObject({ status: 401 })
  expect(getAccessToken()).toBeNull()
  expect(calls).toHaveLength(2) // original + refresh, no retry loop
})

it('turns transport failures into NETWORK_ERROR', async () => {
  const transport: Transport = async () => {
    throw new TypeError('Failed to fetch')
  }
  await expect(createApiClient(transport).request('/courses')).rejects.toMatchObject({
    code: 'NETWORK_ERROR',
    status: 0,
  })
})

it('retries the session refresh after a network blip instead of signing out', async () => {
  jest.useFakeTimers()
  let n = 0
  const transport: Transport = async (req) => {
    if (req.path !== '/auth/refresh') return { status: 200, body: {} }
    if (++n === 1) throw new TypeError('Failed to fetch')
    return { status: 200, body: { accessToken: 'fresh' } }
  }
  const ok = createApiClient(transport).refreshSession()
  await jest.advanceTimersByTimeAsync(600)
  await expect(ok).resolves.toBe(true)
  expect(getAccessToken()).toBe('fresh')
  jest.useRealTimers()
})

it('signs out after the refresh keeps failing with server errors', async () => {
  jest.useFakeTimers()
  setAccessToken('old')
  const { transport, calls } = fakeTransport(() => ({ status: 503, body: null }))
  const ok = createApiClient(transport).refreshSession()
  await jest.advanceTimersByTimeAsync(2500)
  await expect(ok).resolves.toBe(false)
  expect(getAccessToken()).toBeNull()
  expect(calls).toHaveLength(3) // first try + two retries
  jest.useRealTimers()
})
