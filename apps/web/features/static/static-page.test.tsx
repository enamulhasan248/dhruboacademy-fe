import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { SiteFacts } from '@/lib/api/types'
import { FactsProvider } from '@/lib/facts'
import messages from '@/messages/en.json'
import { StaticPage } from './static-page'

const show = (facts: SiteFacts | null) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <FactsProvider value={facts}>
        <StaticPage page="refund" />
      </FactsProvider>
    </NextIntlClientProvider>,
  )

it('the refund policy gives the period from the settings', () => {
  show({ refundDays: 5, methods: [] })
  expect(screen.getByText('Refunds are possible within 5 days of purchase.')).toBeVisible()
  expect(screen.getByRole('heading', { name: '1. How to ask' })).toBeVisible()
})

it('without refunds it says so, and explains nothing about asking', () => {
  show({ refundDays: 0, methods: [] })
  expect(screen.getByText('We do not offer refunds at the moment.')).toBeVisible()
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
})

it('with the period unknown it names none', () => {
  show(null)
  expect(screen.getByText('Refunds are possible for a limited time after purchase.')).toBeVisible()
  expect(screen.getByRole('heading', { name: '1. How to ask' })).toBeVisible()
  expect(screen.queryByText(/\d+ days?/)).toBeNull()
})
