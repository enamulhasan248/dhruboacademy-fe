import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { refreshSession, setAccessToken } from '@/lib/api/client'
import { getMe } from '@/lib/api/endpoints/auth'
import type { AuthUser } from '@/lib/api/types'
import { SessionProvider } from './session'

jest.mock('@/lib/api/endpoints/auth')
jest.mock('@/lib/api/client', () => {
  const listeners = new Set<(token: string | null) => void>()
  return {
    refreshSession: jest.fn(),
    setAccessToken: (token: string | null) => listeners.forEach((l) => l(token)),
    onAccessTokenChange: (l: (token: string | null) => void) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
  }
})

let answer: (text: string) => void
function Courses() {
  const q = useQuery({
    queryKey: ['courses'],
    queryFn: () => new Promise<string>((resolve) => (answer = resolve)),
  })
  return <p>{q.data ?? 'loading'}</p>
}
const show = (client: QueryClient) =>
  render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <Courses />
      </SessionProvider>
    </QueryClientProvider>,
  )

test('a visitor without a session keeps what is still loading', async () => {
  jest.mocked(refreshSession).mockImplementation(async () => {
    setAccessToken(null)
    return false
  })
  await act(async () => void show(new QueryClient()))
  await act(async () => answer('45 courses'))
  expect(await screen.findByText('45 courses')).toBeInTheDocument()
})

test('signing out still forgets everything that was loaded', async () => {
  jest.mocked(getMe).mockResolvedValue({ id: 'u' } as AuthUser)
  jest.mocked(refreshSession).mockImplementation(async () => {
    setAccessToken('token')
    return true
  })
  const client = new QueryClient()
  await act(async () => void show(client))
  client.setQueryData(['me', 'orders'], ['private'])
  act(() => setAccessToken(null))
  expect(client.getQueryData(['me', 'orders'])).toBeUndefined()
})
