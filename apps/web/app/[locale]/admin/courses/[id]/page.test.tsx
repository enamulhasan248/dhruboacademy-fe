import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { adminCoupons, adminCourse, type AdminCourse } from '@/lib/api/endpoints/admin'
import messages from '@/messages/en.json'
import AdminCoursePage from './page'

let allowed: string[] = []
jest.mock('@/lib/api/endpoints/admin')
jest.mock('@/lib/api/endpoints/studio')
jest.mock('next/navigation', () => ({ useParams: () => ({ id: 'c1' }) }))
jest.mock('@/lib/auth/use-can', () => ({
  useCan: () => ({ can: (k: string) => allowed.includes(k), canOpen: () => true }),
}))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/',
}))

const course = {
  id: 'c1',
  slug: 'algebra',
  title: 'Algebra',
  price: '1000.00',
  status: 'PUBLISHED',
  lockVersion: 0,
  deletedAt: null,
  courseAdmin: { id: 't1', fullName: 'Nusrat' },
  teachers: [],
} as unknown as AdminCourse

async function show(keys: string[], over: Partial<AdminCourse> = {}) {
  allowed = keys
  jest.mocked(adminCourse).mockResolvedValue({ ...course, ...over })
  jest
    .mocked(adminCoupons)
    .mockResolvedValue({ items: [], page: 1, pageSize: 100, total: 0 } as never)
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <AdminCoursePage />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  await screen.findByRole('heading', { name: 'Algebra' })
  const tab = screen.queryByRole('tab', { name: 'Pricing and coupons' })
  if (tab) await userEvent.click(tab)
  return { tab, price: screen.queryByLabelText(/Price \(BDT\)/) }
}

it('an admin who may set prices gets the price form', async () => {
  expect((await show(['admin.courses.setPrice'])).price).toHaveValue(1000)
})

it('coupons alone show the tab without a price form', async () => {
  const coupons = await show(['admin.coupons.view'])
  expect(coupons.tab).not.toBeNull()
  expect(coupons.price).toBeNull()
})

it('no tab without either permission', async () => {
  expect((await show([])).tab).toBeNull()
})

it('a deleted course has no price form', async () => {
  expect((await show(['admin.courses.setPrice'], { deletedAt: '2026-12-01' })).tab).toBeNull()
})

it('public details come first, only with their permission and not on a deleted course', async () => {
  await show(['admin.courses.editPublic'], { includes: [], faq: [] })
  expect(screen.getAllByRole('tab')[0]).toHaveTextContent('Public details')
  expect(screen.getByRole('button', { name: 'Save public details' })).toBeInTheDocument()
})

it.each([
  ['without the permission', [], null],
  ['on a deleted course', ['admin.courses.editPublic'], '2026-12-01'],
])('no public details %s', async (_, keys, deletedAt) => {
  await show(keys, { deletedAt, includes: [], faq: [] })
  expect(screen.queryByRole('tab', { name: 'Public details' })).toBeNull()
})
