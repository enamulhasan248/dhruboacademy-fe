import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import {
  adminCoupons,
  adminCourse,
  savePublicDetails,
  type AdminCourse,
} from '@/lib/api/endpoints/admin'
import { studioSubjects } from '@/lib/api/endpoints/studio'
import { ApiError } from '@/lib/api/errors'
import messages from '@/messages/en.json'
import AdminCoursePage from './page'

let allowed: string[] = []
let mockId = 'c1'
jest.mock('@/lib/api/endpoints/admin')
jest.mock('@/lib/api/endpoints/studio')
jest.mock('next/navigation', () => ({ useParams: () => ({ id: mockId }) }))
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
  subjectId: null,
  offlineStudents: 0,
  courseAdmin: { id: 't1', fullName: 'Nusrat' },
  teachers: [],
} as unknown as AdminCourse

async function show(keys: string[], over: Partial<AdminCourse> = {}) {
  allowed = keys
  jest.mocked(adminCourse).mockResolvedValue({ ...course, ...over })
  jest.mocked(studioSubjects).mockResolvedValue([])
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

describe('public details that are typed but not saved', () => {
  const details = { includes: ['Lifetime access'], faq: [] }
  const answer = (over: Partial<AdminCourse>) =>
    jest.mocked(adminCourse).mockResolvedValue({ ...course, ...details, ...over })
  const line = () => screen.getByLabelText('Line 1')

  /** The page with " and notes" typed in the first line. */
  async function typed() {
    mockId = 'c1'
    allowed = ['admin.courses.editPublic']
    answer({})
    jest.mocked(studioSubjects).mockResolvedValue([])
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const page = () => (
      <NextIntlClientProvider locale="en" messages={messages}>
        <QueryClientProvider client={client}>
          <AdminCoursePage />
        </QueryClientProvider>
      </NextIntlClientProvider>
    )
    const { rerender } = render(page())
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Line 1'), ' and notes')
    return {
      user,
      refetch: () => act(() => client.invalidateQueries({ queryKey: ['admin', 'course', 'c1'] })),
      goTo: (id: string) => ((mockId = id), rerender(page())),
    }
  }

  it('are still there after another tab, and refused if the course changed meanwhile', async () => {
    jest
      .mocked(savePublicDetails)
      .mockRejectedValue(new ApiError(409, { code: 'STALE_WRITE', message: '' }))
    const { user, refetch } = await typed()
    await user.click(screen.getByRole('tab', { name: 'Team' }))
    expect(screen.queryByLabelText('Line 1')).toBeNull()
    answer({ lockVersion: 1 })
    await refetch()
    await user.click(screen.getByRole('tab', { name: 'Public details' }))
    expect(line()).toHaveValue('Lifetime access and notes')
    await user.click(screen.getByRole('button', { name: 'Save public details' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(messages.errors.STALE_WRITE)
    expect(savePublicDetails).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ lockVersion: 0 }),
    )
    expect(line()).toHaveValue('Lifetime access and notes')
  })

  it('survive a refetch that fails', async () => {
    const { user, refetch } = await typed()
    jest.mocked(adminCourse).mockRejectedValue(new ApiError(500, { code: 'X', message: '' }))
    await refetch()
    answer({})
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Line 1')).toHaveValue('Lifetime access and notes')
  })

  it('do not show on another course', async () => {
    const { goTo } = await typed()
    answer({ id: 'c2', title: 'Botany' })
    goTo('c2')
    await screen.findByRole('heading', { name: 'Botany' })
    expect(line()).toHaveValue('Lifetime access')
  })
})
