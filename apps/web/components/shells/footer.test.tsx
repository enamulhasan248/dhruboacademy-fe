import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { SiteFacts } from '@/lib/api/types'
import { DEFAULT_FOOTER } from '@/features/site/home-page'
import { FactsProvider } from '@/lib/facts'
import messages from '@/messages/en.json'
import { Footer } from './public-header'

jest.mock('motion/react', () => ({ useInView: () => true }))
jest.mock('./scribble-nav', () => ({ ScribbleNav: () => null }))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
}))

const show = (facts: SiteFacts | null, pay = true) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <FactsProvider value={facts}>
        <Footer content={{ ...DEFAULT_FOOTER, pay }} />
      </FactsProvider>
    </NextIntlClientProvider>,
  )

it('has a badge for each payment method that is on, and no other', () => {
  show({ refundDays: 5, methods: ['bkash'] })
  expect(screen.getByText('bKash')).toBeVisible()
  expect(screen.queryByText(/nagad|sslcommerz/i)).toBeNull()
  expect(screen.getByText(DEFAULT_FOOTER.payNote)).toBeVisible()
})

it.each<[SiteFacts | null, boolean]>([
  [{ refundDays: 5, methods: [] }, true],
  [null, true],
  [{ refundDays: 5, methods: ['bkash'] }, false],
])('facts %j, switch %s: neither badges nor the line under them', (facts, pay) => {
  show(facts, pay)
  expect(screen.queryByText(/bkash|nagad|sslcommerz/i)).toBeNull()
  expect(screen.queryByText(DEFAULT_FOOTER.payNote)).toBeNull()
})
