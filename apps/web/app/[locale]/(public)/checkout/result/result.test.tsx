import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { getOrder, type Order } from '@/lib/api/endpoints/commerce'
import messages from '@/messages/en.json'
import ResultPage from './page'

jest.mock('@/lib/api/endpoints/commerce')
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams('order=o1') }))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

const show = (status: Order['status'], payment: string, over = {}) => {
  jest.mocked(getOrder).mockResolvedValue({
    id: 'o1',
    orderNo: 'ORD-1',
    status,
    courseSlug: 'algebra',
    courseTitle: 'Algebra',
    totalAmount: '1000.00',
    payments: [{ status: payment, method: 'BKASH', ...over }],
  } as unknown as Order)
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>
        <ResultPage />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
}

it('a payment an admin still has to check: says the course waits for it, and offers no way in', async () => {
  show('PENDING', 'ON_HOLD')
  expect(
    await screen.findByRole('heading', { name: 'Payment received. Waiting for review' }),
  ).toBeVisible()
  expect(screen.getByText(/after an admin reviews and approves your payment/)).toBeVisible()
  expect(screen.queryByText(/successful|seconds/i)).toBeNull()
  expect(screen.queryByRole('link', { name: 'Start learning' })).toBeNull()
})

it('a paid order opens at once and says nothing about a review', async () => {
  show('PAID', 'VALIDATED')
  expect(await screen.findByRole('heading', { name: 'Payment successful' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Start learning' })).toHaveAttribute(
    'href',
    '/learn/algebra',
  )
  expect(screen.queryByText(/admin reviews/)).toBeNull()
})

it('a held SSLCommerz payment that was refused: no course is promised, and no empty reason', async () => {
  show('PENDING', 'REJECTED', { method: 'SSLCOMMERZ', requiresReview: true, failureReason: null })
  expect(
    await screen.findByRole('heading', { name: 'We could not confirm your payment' }),
  ).toBeVisible()
  expect(screen.queryByText(/admin reviews|No money was taken|Reason/)).toBeNull()
})

it('a refused bKash payment gives the reason', async () => {
  show('PENDING', 'FAILED', { failureReason: 'Wrong amount' })
  expect(await screen.findByText('Reason: Wrong amount')).toBeVisible()
})
