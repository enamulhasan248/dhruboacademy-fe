import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { getCourse, getCourseOutline } from '@/lib/api/endpoints/catalog'
import { myOrders } from '@/lib/api/endpoints/commerce'
import { getNode, myCourses } from '@/lib/api/endpoints/learning'
import { ApiError } from '@/lib/api/errors'
import { FactsProvider } from '@/lib/facts'
import messages from '@/messages/en.json'
import PreviewPage from './page'

let user: { role: string; courseRoles: [] } | null = null
jest.mock('@/lib/auth/session', () => ({
  useSession: () => ({ user, status: user ? 'authenticated' : 'anonymous' }),
}))
jest.mock('@/lib/api/endpoints/catalog')
jest.mock('@/lib/api/endpoints/commerce')
jest.mock('@/lib/api/endpoints/learning')
jest.mock('@/features/catalog/track-event', () => ({ TrackEvent: () => null }))
jest.mock('@/features/learn/lesson-content', () => ({ LessonContent: () => 'The lesson' }))
jest.mock('@/components/kit/motion', () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'algebra', nodeId: 'n1' }),
  notFound: jest.fn(),
}))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === 'string' ? href : '#login'}>{children}</a>
  ),
}))

const lesson = (id: string, title: string, isFreePreview: boolean) => ({
  id,
  title,
  nodeType: 'LESSON',
  contentKind: 'TEXT',
  depth: 1,
  isFreePreview,
  children: [],
})
const order = (over: object = {}) =>
  jest.mocked(myOrders).mockResolvedValue({
    items: [
      {
        id: 'o1',
        orderNo: 'ORD-1',
        courseId: 'c1',
        status: 'PENDING',
        paymentStatus: 'ON_HOLD',
        ...over,
      },
    ],
  } as never)

beforeAll(() => {
  // jsdom has no modal dialogs
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})
beforeEach(() => {
  jest.mocked(myOrders).mockReset()
  jest.mocked(myCourses).mockReset().mockResolvedValue([])
  jest.mocked(getCourse).mockResolvedValue({
    id: 'c1',
    title: 'Algebra',
    price: '1000.00',
    counts: { lessons: 2 },
  } as never)
  jest
    .mocked(getCourseOutline)
    .mockResolvedValue([lesson('n1', 'Sets', true), lesson('n2', 'Groups', false)] as never)
  jest.mocked(getNode).mockResolvedValue({ node: { title: 'Sets' }, revision: null } as never)
})

/** The page with the dialog of a locked lesson open. */
async function show(role: string | null) {
  user = role ? { role, courseRoles: [] } : null
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <FactsProvider value={{ refundDays: 5, methods: ['bkash'] }}>
          <PreviewPage />
        </FactsProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
  await userEvent.click((await screen.findAllByRole('button', { name: /Groups/ }))[0])
  await act(async () => {})
  return screen.getByRole('dialog')
}
const locked = () =>
  jest.mocked(getNode).mockRejectedValue(new ApiError(403, { code: 'NOT_ENROLLED', message: '' }))
const links = (el: HTMLElement, name: string) =>
  within(el)
    .queryAllByRole('link', { name })
    .map((x) => x.getAttribute('href'))
const WAITS = /We received your payment \(ORD-1\)\. Your course will be available after an admin/

it('a student whose payment is being checked: the message and the order in all three places, nothing to buy', async () => {
  order()
  locked()
  const dialog = await show('STUDENT')
  expect(await screen.findAllByText(WAITS)).toHaveLength(3)
  expect(links(document.body, 'See status')).toEqual(Array(3).fill('/account/orders/o1'))
  expect(within(dialog).getByText(WAITS)).toBeVisible()
  expect(links(dialog, 'See status')).toHaveLength(1)
  expect(screen.queryByText(/buy|1,000|refund/i)).toBeNull()
  // Still says why there is no lesson here.
  expect(screen.getAllByText(/This lesson is locked/)).toHaveLength(2)
})

it.each([
  ['refused', { paymentStatus: 'REJECTED' }],
  ['for another course', { courseId: 'c2' }],
])('a student with an order %s buys as before', async (_, over) => {
  order(over)
  locked()
  const dialog = await show('STUDENT')
  expect(myOrders).toHaveBeenCalled()
  expect(links(document.body, 'Buy now')).toEqual(Array(3).fill('/checkout/algebra'))
  expect(dialog).toHaveTextContent(/1,000.*Refunds are possible within 5 days/)
  expect(screen.queryByText(WAITS)).toBeNull()
})

it('a visitor sees the page as before and asks for no orders', async () => {
  const dialog = await show(null)
  expect(screen.getByText('The lesson')).toBeVisible()
  expect(screen.getByText(/You are previewing this course/)).toBeVisible()
  expect(links(document.body, 'Buy now')).toHaveLength(2)
  expect(dialog).toHaveTextContent(/1,000.*Refunds are possible within 5 days/)
  expect(myOrders).not.toHaveBeenCalled()
  expect(myCourses).not.toHaveBeenCalled()
})

it('a teacher of another course has nothing to buy and asks for no orders', async () => {
  await show('TEACHER')
  expect(screen.getAllByText(/^Teachers can open the free preview lessons/)).toHaveLength(2)
  expect(links(document.body, 'Buy now')).toHaveLength(0)
  expect(myOrders).not.toHaveBeenCalled()
  expect(myCourses).not.toHaveBeenCalled()
})
