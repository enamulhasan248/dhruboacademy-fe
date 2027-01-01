import { renderHook } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import en from '@/messages/en.json'
import { ApiError } from './errors'
import { useErrorMessage } from './use-error-message'

const hook = (locale: 'en') =>
  renderHook(() => useErrorMessage(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale={locale} messages={en}>
        {children}
      </NextIntlClientProvider>
    ),
  }).result.current

it('translates known codes', () => {
  const e = new ApiError(409, { code: 'COUPON_EXHAUSTED', message: 'x' })
  expect(hook('en')(e)).toBe('This coupon has been fully used.')
})

it('falls back to the generic text with the request reference for unknown codes', () => {
  const e = new ApiError(500, { code: 'LEDGER_APPEND_ONLY', message: 'x', requestId: 'req-1' })
  expect(hook('en')(e)).toBe('Something went wrong. Please try again. Reference: req-1')
})

it('never leaks raw errors', () => {
  expect(hook('en')(new Error('SQLSTATE 45000 secret'))).toBe(en.errors.generic)
})
