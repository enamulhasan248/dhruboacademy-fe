import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { adminCourses, enrollments } from '@/lib/api/endpoints/admin'
import messages from '@/messages/en.json'
import EnrollmentsPage from './page'

let allowed: string[] = []
jest.mock('@/lib/api/endpoints/admin')
jest.mock('@/lib/auth/use-can', () => ({
  useCan: () => ({
    can: (k: string) => allowed.includes(k),
    canOpen: (p: string) => (p === '/admin/users' ? allowed.includes('admin.users.view') : true),
  }),
}))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
  useRouter: () => ({ push: jest.fn() }),
}))

async function show(keys: string[]) {
  allowed = keys
  jest.mocked(enrollments).mockResolvedValue({
    items: [
      {
        id: 'e1',
        user: { id: 's1', fullName: 'Mitu' },
        course: { id: 'c1', title: 'Algebra' },
        status: 'ACTIVE',
        source: 'MANUAL_GRANT',
        grantedAt: '2026-12-29T00:00:00Z',
      },
    ],
    page: 1,
    pageSize: 20,
    total: 1,
  } as never)
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <EnrollmentsPage />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  await screen.findAllByText('Mitu')
}

beforeEach(() => jest.clearAllMocks())

it('view and grant alone: the button, no course filter, no link to the student', async () => {
  await show(['admin.enrollments.view', 'admin.enrollments.grant'])
  expect(screen.getByRole('button', { name: 'Grant access' })).toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Course' })).toBeNull()
  expect(adminCourses).not.toHaveBeenCalled()
  expect(screen.queryByRole('link', { name: 'Mitu' })).toBeNull()
})

it('view alone has no Grant button', async () => {
  await show(['admin.enrollments.view'])
  expect(screen.queryByRole('button', { name: 'Grant access' })).toBeNull()
})
