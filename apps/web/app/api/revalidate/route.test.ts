/** @jest-environment node */
import { revalidateTag } from 'next/cache'
import { POST } from './route'

jest.mock('next/cache', () => ({ revalidateTag: jest.fn() }))

const ID = '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b'
const call = (body: unknown, secret?: string) =>
  POST(
    new Request('http://x/api/revalidate', {
      method: 'POST',
      headers: secret ? { 'x-revalidate-secret': secret } : {},
      body: JSON.stringify(body),
    }),
  )

beforeEach(() => {
  process.env.REVALIDATE_SECRET = 's3cret'
  jest.mocked(revalidateTag).mockClear()
})

it('revalidates allowed tags with the right secret', async () => {
  const res = await call({ tags: [`course:${ID}`, 'catalog'] }, 's3cret')
  expect(res.status).toBe(200)
  expect(revalidateTag).toHaveBeenCalledWith(`course:${ID}`, { expire: 0 })
  expect(revalidateTag).toHaveBeenCalledTimes(2)
})

it('hides itself without the secret', async () => {
  expect((await call({ tags: ['catalog'] })).status).toBe(404)
  expect((await call({ tags: ['catalog'] }, 'wrong!')).status).toBe(404)
  expect(revalidateTag).not.toHaveBeenCalled()
})

it('rejects unknown tags', async () => {
  expect((await call({ tags: ['users'] }, 's3cret')).status).toBe(422)
  expect((await call({}, 's3cret')).status).toBe(422)
})

it('revalidates the editable site pages, nothing else under site:', async () => {
  expect((await call({ tags: ['site:about', 'site:contact', 'site:home'] }, 's3cret')).status).toBe(
    200,
  )
  expect(revalidateTag).toHaveBeenCalledWith('site:home', { expire: 0 })
  expect(revalidateTag).toHaveBeenCalledWith('site:contact', { expire: 0 })
  expect((await call({ tags: ['site:terms'] }, 's3cret')).status).toBe(422)
})

it('revalidates subjects and course facts', async () => {
  expect((await call({ tags: ['site:subjects', 'site:facts'] }, 's3cret')).status).toBe(200)
  expect(revalidateTag).toHaveBeenCalledWith('site:subjects', { expire: 0 })
  expect(revalidateTag).toHaveBeenCalledWith('site:facts', { expire: 0 })
})
