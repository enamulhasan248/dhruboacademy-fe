import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import MyLearningPage from '@/app/[locale]/(public)/account/page'
import OrdersPage from '@/app/[locale]/(public)/account/orders/page'
import OrderPage from '@/app/[locale]/(public)/account/orders/[id]/page'
import CheckoutPage from '@/app/[locale]/(public)/checkout/[slug]/page'
import { getCourse, listCourses } from '@/lib/api/endpoints/catalog'
import { getOrder, myOrders, paymentMethods } from '@/lib/api/endpoints/commerce'
import { myCourses } from '@/lib/api/endpoints/learning'
import type { SiteFacts } from '@/lib/api/types'
import { FactsProvider } from '@/lib/facts'
import messages from '@/messages/en.json'

// What a student sees who has paid with bKash and comes back before an admin has checked it.
jest.mock('@/lib/api/endpoints/catalog')
jest.mock('@/lib/api/endpoints/commerce')
jest.mock('@/lib/api/endpoints/learning')
jest.mock('@/lib/auth/session', () => ({
  useSession: () => ({ user: { role: 'STUDENT', fullName: 'X', emailVerifiedAt: '2026-12-01' } }),
}))
jest.mock('@/features/catalog/track-event', () => ({ TrackEvent: () => null }))
jest.mock('@/components/meta-pixel', () => ({ PixelEvent: () => null }))
jest.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'algebra', id: 'o1' }),
  useSearchParams: () => new URLSearchParams(),
}))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
  useRouter: () => ({ push: jest.fn() }),
}))

beforeEach(() => jest.mocked(myCourses).mockResolvedValue([]))

const WAITS =
  'We received your payment (ORD-1). Your course will be available after an admin reviews and approves it. You don’t need to pay again.'
const expiresAt = new Date(Date.now() + 3_600_000).toISOString()

const show = (ui: React.ReactNode, facts: SiteFacts | null = null) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <FactsProvider value={facts}>{ui}</FactsProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )

const checkout = (paymentStatus: string | null, status = 'PUBLISHED') => {
  jest.mocked(getCourse).mockResolvedValue({
    id: 'c1',
    slug: 'algebra',
    title: 'Algebra',
    status,
    price: '1000.00',
    language: 'en',
    teachers: [],
    subject: null,
  } as never)
  jest.mocked(myOrders).mockResolvedValue({
    items: [
      { id: 'o1', orderNo: 'ORD-1', courseId: 'c1', status: 'PENDING', paymentStatus, expiresAt },
    ],
  } as never)
  jest.mocked(paymentMethods).mockResolvedValue({ bkash: {}, sslcommerz: false } as never)
  show(<CheckoutPage />)
}

it.each(['PUBLISHED', 'UNPUBLISHED'])(
  'checkout of a %s course whose payment is being checked: says so, with nothing left to pay',
  async (status) => {
    checkout('ON_HOLD', status)
    expect(await screen.findByText(WAITS)).toBeVisible()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText(/send the money|unpaid|no longer on sale/)).toBeNull()
  },
)

it('checkout with bKash says before paying that an admin has to approve it', async () => {
  checkout(null)
  expect(
    await screen.findByText(
      /^You send the money.*after an admin reviews and approves your payment\. We will email you when it opens\.$/,
    ),
  ).toBeVisible()
  expect(screen.queryByText(WAITS)).toBeNull()
  expect(await screen.findByRole('button', { name: 'Continue to bKash payment' })).toBeVisible()
})

const order = (payment: string, facts: SiteFacts | null, enrolled = false) => {
  jest.mocked(getOrder).mockResolvedValue({
    id: 'o1',
    orderNo: 'ORD-1',
    status: 'PENDING',
    courseSlug: 'algebra',
    courseTitle: 'Algebra',
    listPrice: '1000.00',
    discountAmount: '0.00',
    totalAmount: '1000.00',
    refundedAmount: '0.00',
    createdAt: '2026-12-29T00:00:00Z',
    expiresAt,
    enrolled,
    payments: [
      { id: 'p1', status: payment, amount: '1000.00', initiatedAt: '2026-12-29T00:00:00Z' },
    ],
    refunds: [],
  } as never)
  show(<OrderPage />, facts)
}

it('the order says the course waits for an admin, and does not ask for money', async () => {
  order('ON_HOLD', { refundDays: 5, methods: ['bkash'] })
  expect(await screen.findByText(WAITS)).toBeVisible()
  expect(screen.queryByText('Resume payment')).toBeNull()
  expect(screen.getByText(/Refunds are possible within 5 days of purchase\.$/)).toBeVisible()
})

it('an order that is not being checked says neither; no refund period, no promise', async () => {
  order('FAILED', null)
  expect(await screen.findByText('Resume payment')).toBeVisible()
  expect(screen.queryByText(/admin reviews/)).toBeNull()
  expect(screen.queryByText(/Refunds are possible/)).toBeNull()
})

it('the order of a student who has the course already: go to it, no message and nothing to pay', async () => {
  order('ON_HOLD', null, true)
  expect(await screen.findByText('Go to course')).toBeVisible()
  expect(screen.queryByText(/admin reviews/)).toBeNull()
  expect(screen.queryByText('Resume payment')).toBeNull()
})

const orders = (...rows: object[]) =>
  jest.mocked(myOrders).mockResolvedValue({
    items: rows.map((x) => ({
      id: 'o1',
      orderNo: 'ORD-1',
      courseId: 'c1',
      courseTitle: 'Algebra',
      status: 'PENDING',
      totalAmount: '1000.00',
      createdAt: '2026-12-29T00:00:00Z',
      expiresAt,
      ...x,
    })),
    total: rows.length,
    page: 1,
    pageSize: 20,
  } as never)

const card = (id: string, title: string) => ({
  id,
  slug: id,
  title,
  price: '1000.00',
  hashtags: [],
  teachers: [],
  subject: null,
  studentCount: 0,
  language: 'en',
  status: 'PUBLISHED',
  counts: { chapters: 0, lessons: 0, videos: 0, pdfs: 0, images: 0, files: 0, quizzes: 0 },
})
const owns = (ids: string[], status = 'ACTIVE') =>
  jest.mocked(myCourses).mockResolvedValue(
    ids.map((id) => ({
      courseId: id,
      status,
      progressPercent: 0,
      lessonsDone: 0,
      lessonsTotal: 1,
      course: card(id, id),
    })) as never,
  )
const learning = (owned: string[] = []) => {
  jest.mocked(listCourses).mockResolvedValue({
    items: [card('c1', 'Algebra'), card('c2', 'Botany')],
  } as never)
  owns(owned)
  show(<MyLearningPage />)
}

it('My Learning names the course that waits, and does not ask to pick a first one', async () => {
  orders({ paymentStatus: 'ON_HOLD' })
  learning()
  expect(await screen.findByText(WAITS)).toBeVisible()
  expect(screen.getByText('Algebra')).toBeVisible()
  expect(screen.queryByText(/Pick your first course|You have no courses yet/)).toBeNull()
  // Recommended: the other course only.
  expect(await screen.findByRole('heading', { name: 'Botany' })).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Algebra' })).toBeNull()
})

it.each([
  ['a refused payment', [{ paymentStatus: 'REJECTED' }]],
  ['no order', []],
])('My Learning with %s is as before', async (_, rows) => {
  orders(...rows)
  learning()
  expect(await screen.findByText('You have no courses yet')).toBeVisible()
  expect(await screen.findByRole('heading', { name: 'Algebra' })).toBeVisible()
  expect(screen.queryByText(/admin reviews/)).toBeNull()
})

it('My Learning does not say a course is still to come when the student has it', async () => {
  orders({ paymentStatus: 'ON_HOLD' })
  learning(['c1'])
  expect(await screen.findByText('Your courses')).toBeVisible()
  expect(await screen.findByRole('heading', { name: 'Botany' })).toBeVisible()
  expect(screen.queryByText(/admin reviews/)).toBeNull()
})

it('the orders list says it above the list', async () => {
  orders({ paymentStatus: 'ON_HOLD' })
  show(<OrdersPage />)
  const message = await screen.findByText(WAITS)
  const table = await screen.findByRole('table')
  expect(message.compareDocumentPosition(table)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  expect(screen.queryByText('Resume payment')).toBeNull()
})

it('the orders list leaves out a course the student has, and keeps the others', async () => {
  owns(['c1'])
  orders(
    { paymentStatus: 'ON_HOLD' },
    { id: 'o2', orderNo: 'ORD-2', courseId: 'c2', paymentStatus: 'ON_HOLD' },
  )
  show(<OrdersPage />)
  expect(await screen.findByText(WAITS.replace('ORD-1', 'ORD-2'))).toBeVisible()
  await waitFor(() => expect(screen.queryByText(WAITS)).toBeNull())
  expect(screen.queryByText('Resume payment')).toBeNull()
})

it('the orders list says it when the access of before was taken back', async () => {
  owns(['c1'], 'REVOKED')
  orders({ paymentStatus: 'ON_HOLD' })
  show(<OrdersPage />)
  await waitFor(() => expect(myCourses).toHaveBeenCalled())
  expect(await screen.findByText(WAITS)).toBeVisible()
})

it.each([
  ['a refused payment', [{ paymentStatus: 'REJECTED' }], 'Resume payment'],
  ['a paid order', [{ status: 'PAID', paymentStatus: 'ON_HOLD' }], 'View'],
  ['no order', [], 'No orders yet'],
])('the orders list with %s has no such message', async (_, rows, shown) => {
  orders(...rows)
  show(<OrdersPage />)
  expect((await screen.findAllByText(shown))[0]).toBeVisible()
  expect(screen.queryByText(/admin reviews/)).toBeNull()
})

it('a refused payment: the order offers to pay again and promises no course', async () => {
  order('REJECTED', null)
  expect(await screen.findByText('Resume payment')).toBeVisible()
  expect(screen.queryByText(/admin reviews/)).toBeNull()
})
