import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import OrderPage from '@/app/[locale]/(public)/account/orders/[id]/page'
import CheckoutPage from '@/app/[locale]/(public)/checkout/[slug]/page'
import { getCourse } from '@/lib/api/endpoints/catalog'
import { getOrder, myOrders, paymentMethods } from '@/lib/api/endpoints/commerce'
import type { SiteFacts } from '@/lib/api/types'
import { FactsProvider } from '@/lib/facts'
import messages from '@/messages/en.json'

// What a student sees who has paid with bKash and comes back before an admin has checked it.
jest.mock('@/lib/api/endpoints/catalog')
jest.mock('@/lib/api/endpoints/commerce')
jest.mock('@/lib/auth/session', () => ({
  useSession: () => ({ user: { fullName: 'X', emailVerifiedAt: '2026-12-01' } }),
}))
jest.mock('@/features/catalog/use-owned', () => ({ useOwned: () => new Map() }))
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
    items: [{ id: 'o1', orderNo: 'ORD-1', courseId: 'c1', paymentStatus, expiresAt }],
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

const order = (payment: string, facts: SiteFacts | null) => {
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
