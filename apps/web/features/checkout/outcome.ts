import type { Order } from '@/lib/api/endpoints/commerce'
import type { OrderStatus, PaymentStatus } from '@/lib/api/types'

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

const isPaid = (s: OrderStatus) => s === 'PAID' || s === 'PARTIALLY_REFUNDED' || s === 'REFUNDED'

/** The one rule for "an admin is checking this payment", from the order and its last payment. */
export const inReview = (order: OrderStatus, lastPayment: PaymentStatus | null | undefined) =>
  lastPayment === 'ON_HOLD' && !isPaid(order)

/** W1-20. The browser never reports the outcome: this page asks the server until the order settles (X-02). */
export function outcomeOf(o: Order, waitedMs: number): Outcome {
  const last = o.payments.at(-1)
  if (last?.status === 'DUPLICATE') return 'owned'
  if (isPaid(o.status)) return 'success'
  // A held payment an admin refused. It keeps requiresReview, because the money is owed back.
  if (last?.status === 'REJECTED') return 'rejected'
  // Before the order's own state: the review may outlast the order, and the answer to it matters more.
  if (inReview(o.status, last?.status) || last?.requiresReview) return 'review'
  if (last?.status === 'FAILED' && last.method === 'BKASH') return 'rejected'
  if (o.status === 'EXPIRED' || o.status === 'CANCELLED') return 'expired'
  if (last?.status === 'FAILED') return 'failed'
  if (last?.status === 'CANCELLED') return 'cancelled'
  return waitedMs > SLOW_AFTER_MS ? 'pendingLong' : 'confirming'
}
