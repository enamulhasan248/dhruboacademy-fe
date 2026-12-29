import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { myOrders } from '@/lib/api/endpoints/commerce'
import type { CourseDetail, SiteFacts } from '@/lib/api/types'
import { FactsProvider } from '@/lib/facts'
import messages from '@/messages/en.json'
import { BuyBox, MobileBuyBar } from './buy-box'

let user: { role: string } | null = null
jest.mock('@/lib/auth/session', () => ({
  useSession: () => ({ user, status: user ? 'authenticated' : 'anonymous' }),
}))
jest.mock('@/lib/api/endpoints/commerce')
jest.mock('./use-owned', () => ({ useOwned: () => new Map() }))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === 'string' ? href : '#x'}>{children}</a>
  ),
}))

const course = {
  id: 'c1',
  slug: 'algebra',
  price: '1000.00',
  status: 'PUBLISHED',
  counts: { lessons: 2, pdfs: 0, quizzes: 0 },
  includes: ['Printed notes'],
  faq: [],
  offlineStudents: 0,
} as unknown as CourseDetail

const show = (facts: SiteFacts | null, over: Partial<CourseDetail> = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <FactsProvider value={facts}>
          <BuyBox course={{ ...course, ...over }} outline={[]} />
          <MobileBuyBar course={{ ...course, ...over }} />
        </FactsProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
beforeEach(() => {
  user = null
  jest.mocked(myOrders).mockReset()
})
const lines = () => screen.getAllByRole('listitem').map((x) => x.textContent)

it('lists the live counts, the lines of the course, then what the settings say', () => {
  show({ refundDays: 5, methods: ['bkash'] })
  expect(lines()).toEqual(['2 lessons', 'Printed notes', '5-day refund', 'Pay in BDT with bKash'])
})

it('names every method that is on', () => {
  show({ refundDays: 5, methods: ['bkash', 'sslcommerz'] })
  expect(screen.getByText('Pay in BDT with bKash and SSLCommerz')).toBeVisible()
})

it.each([[{ refundDays: 0, methods: [] }], [null]])(
  'promises no refund and no way to pay with facts %j',
  (facts) => {
    show(facts)
    expect(lines()).toEqual(['2 lessons', 'Printed notes'])
    expect(screen.queryByText(/refund|pay in/i)).toBeNull()
  },
)

it('a free course has no refund and no payment line', () => {
  show({ refundDays: 5, methods: ['bkash'] }, { price: '0.00' })
  expect(lines()).toEqual(['2 lessons', 'Printed notes'])
})

describe('a student with an order', () => {
  const bkash: SiteFacts = { refundDays: 5, methods: ['bkash'] }
  const order = (over = {}) => {
    user = { role: 'STUDENT' }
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
  }

  it.each(['PUBLISHED', 'UNPUBLISHED'] as const)(
    'whose payment is being checked: the message and the order, nothing to buy (%s)',
    async (status) => {
      order()
      show(bkash, { status })
      expect(await screen.findByText(/^We received your payment \(ORD-1\)\./)).toBeVisible()
      // One in the box, one in the bar at the bottom of a phone.
      const links = screen.getAllByRole('link')
      expect(links.map((x) => [x.textContent, x.getAttribute('href')])).toEqual([
        ['See status', '/account/orders/o1'],
        ['See status', '/account/orders/o1'],
      ])
      expect(screen.queryByText(/pay in bdt|no longer on sale/i)).toBeNull()
    },
  )

  it.each([
    ['refused', { paymentStatus: 'REJECTED' }],
    ['for another course', { courseId: 'c2' }],
  ])('%s: can buy as usual', async (_, over) => {
    order(over)
    show(bkash)
    await act(async () => {})
    expect(myOrders).toHaveBeenCalled()
    expect(screen.getAllByText('Buy now')).toHaveLength(2)
    expect(screen.getByText('Pay in BDT with bKash')).toBeVisible()
    expect(screen.queryByText(/We received/)).toBeNull()
  })

  it('a visitor asks the API for no orders', async () => {
    show(bkash)
    await act(async () => {})
    expect(myOrders).not.toHaveBeenCalled()
  })
})
