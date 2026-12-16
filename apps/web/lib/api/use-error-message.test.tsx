import { renderHook } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import bn from '@/messages/bn.json'
import en from '@/messages/en.json'
import { ApiError } from './errors'
import { useErrorMessage } from './use-error-message'

const hook = (locale: 'en' | 'bn') =>
  renderHook(() => useErrorMessage(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale={locale} messages={locale === 'en' ? en : bn}>
        {children}
      </NextIntlClientProvider>
    ),
  }).result.current

it('translates known codes in both languages', () => {
  const e = new ApiError(409, { code: 'COUPON_EXHAUSTED', message: 'x' })
  expect(hook('en')(e)).toBe('This coupon has been fully used.')
  expect(hook('bn')(e)).toBe(bn.errors.COUPON_EXHAUSTED)
})

it('falls back to the generic text with the request reference for unknown codes', () => {
  const e = new ApiError(500, { code: 'LEDGER_APPEND_ONLY', message: 'x', requestId: 'req-1' })
  expect(hook('en')(e)).toBe('Something went wrong. Please try again. Reference: req-1')
})

it('never leaks raw errors', () => {
  expect(hook('en')(new Error('SQLSTATE 45000 secret'))).toBe(en.errors.generic)
})
