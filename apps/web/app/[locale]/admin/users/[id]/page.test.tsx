import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { user } from '@/lib/api/endpoints/admin'
import messages from '@/messages/en.json'
import UserPage from './page'

let allowed: string[] = []
jest.mock('@/lib/api/endpoints/admin')
jest.mock('next/navigation', () => ({ useParams: () => ({ id: 'u1' }) }))
jest.mock('@/lib/auth/session', () => ({ useSession: () => ({ user: { id: 'me' } }) }))
jest.mock('@/lib/auth/use-can', () => ({
  useCan: () => ({ can: (k: string) => allowed.includes(k), canOpen: () => true }),
}))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
  useRouter: () => ({ push: jest.fn() }),
}))

async function grantButton(role: string, status: string, keys = ['admin.enrollments.grant']) {
  allowed = keys
  jest.mocked(user).mockResolvedValue({
    id: 'u1',
    fullName: 'Mitu',
    email: 'mitu@example.com',
    role,
    status,
    createdAt: '2026-12-01T00:00:00Z',
    preferredLocale: 'en',
    courseRoles: [],
    recentSignIns: [],
  } as never)
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <UserPage />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  await screen.findByRole('heading', { name: 'Mitu' })
  return screen.queryByRole('button', { name: 'Grant access' })
}

it('offers Grant access for an active student', async () => {
  expect(await grantButton('STUDENT', 'ACTIVE')).toBeInTheDocument()
})

it.each([
  ['a teacher', 'TEACHER', 'ACTIVE', undefined],
  ['a suspended student', 'STUDENT', 'SUSPENDED', undefined],
  ['someone without the permission', 'STUDENT', 'ACTIVE', []],
])('has no Grant access for %s', async (_, role, status, keys) => {
  expect(await grantButton(role, status, keys)).toBeNull()
})
