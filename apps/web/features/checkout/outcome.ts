import type { Order } from '@/lib/api/endpoints/commerce'

export type Outcome =
  | 'confirming'
  | 'success'
  | 'pendingLong'
  | 'failed'
  | 'cancelled'
  | 'review'
  | 'rejected'
  | 'expired'
  | 'owned'
export const SLOW_AFTER_MS = 60_000

/** W1-20. The browser never reports the outcome: this page asks the server until the order settles (X-02). */
export function outcomeOf(o: Order, waitedMs: number): Outcome {
  const last = o.payments.at(-1)
  if (last?.status === 'DUPLICATE') return 'owned'
  if (o.status === 'PAID' || o.status === 'PARTIALLY_REFUNDED' || o.status === 'REFUNDED')
    return 'success'
  // Before the order's own state: the review may outlast the order, and the answer to it matters more.
  if (last?.status === 'ON_HOLD' || last?.requiresReview) return 'review'
  if (last?.status === 'FAILED' && last.method === 'BKASH') return 'rejected'
  if (o.status === 'EXPIRED' || o.status === 'CANCELLED') return 'expired'
  if (last?.status === 'FAILED' || last?.status === 'REJECTED') return 'failed'
  if (last?.status === 'CANCELLED') return 'cancelled'
  return waitedMs > SLOW_AFTER_MS ? 'pendingLong' : 'confirming'
}
