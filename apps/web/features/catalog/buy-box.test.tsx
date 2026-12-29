import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { CourseDetail, SiteFacts } from '@/lib/api/types'
import { FactsProvider } from '@/lib/facts'
import messages from '@/messages/en.json'
import { BuyBox } from './buy-box'

jest.mock('@/lib/auth/session', () => ({
  useSession: () => ({ user: null, status: 'anonymous' }),
}))
jest.mock('./use-owned', () => ({ useOwned: () => new Map() }))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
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
        </FactsProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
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
