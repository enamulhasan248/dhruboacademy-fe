import type { Order } from '@/lib/api/endpoints/commerce'
import { outcomeOf } from './outcome'

const order = (
  status: Order['status'],
  payments: Partial<Order['payments'][number]>[] = [],
): Order =>
  ({
    status,
    payments: payments.map((p) => ({ status: 'INITIATED', requiresReview: false, ...p })),
  }) as Order

it('trusts only the server state of the order and its last payment', () => {
  expect(outcomeOf(order('PAID', [{ status: 'VALIDATED' }]), 0)).toBe('success')
  expect(outcomeOf(order('PAID', [{ status: 'VALIDATED' }, { status: 'DUPLICATE' }]), 0)).toBe(
    'owned',
  )
  expect(outcomeOf(order('EXPIRED', [{ status: 'INITIATED' }]), 0)).toBe('expired')
  expect(outcomeOf(order('PENDING', [{ status: 'FAILED' }]), 0)).toBe('failed')
  expect(outcomeOf(order('PENDING', [{ status: 'CANCELLED' }]), 0)).toBe('cancelled')
  expect(outcomeOf(order('PENDING', [{ status: 'PENDING', requiresReview: true }]), 0)).toBe(
    'review',
  )
  // A retry after a failure is judged by the newest attempt.
  expect(outcomeOf(order('PENDING', [{ status: 'FAILED' }, { status: 'INITIATED' }]), 0)).toBe(
    'confirming',
  )
})

it('a bKash payment waits for review, then is rejected, whatever happened to the order meanwhile', () => {
  for (const s of ['PENDING', 'EXPIRED'] as const) {
    expect(outcomeOf(order(s, [{ status: 'ON_HOLD', method: 'BKASH' }]), 0)).toBe('review')
    expect(outcomeOf(order(s, [{ status: 'FAILED', method: 'BKASH' }]), 0)).toBe('rejected')
  }
  expect(outcomeOf(order('PAID', [{ status: 'FAILED', method: 'BKASH' }]), 0)).toBe('success')
})

it('a held payment an admin refused is not one that still waits', () => {
  // The database keeps requires_review on it: the money is owed back.
  expect(outcomeOf(order('PENDING', [{ status: 'REJECTED', requiresReview: true }]), 0)).toBe(
    'rejected',
  )
})

it('says "waiting for the bank" after a minute instead of spinning forever', () => {
  expect(outcomeOf(order('PENDING', [{ status: 'PENDING' }]), 59_000)).toBe('confirming')
  expect(outcomeOf(order('PENDING', [{ status: 'PENDING' }]), 61_000)).toBe('pendingLong')
})
