import { request } from '../client'
import type { Id, IsoDate, Money, OrderStatus, Page, PaymentStatus, RefundStatus } from '../types'

export type PaymentMethod = 'SSLCOMMERZ' | 'BKASH'

/** Where students send the money (D-059). */
export interface BkashAccount {
  number: string
  accountType: 'PERSONAL' | 'MERCHANT'
  qrUrl: string | null
  instructions: string | null
}

export interface Quote {
  courseId: Id
  listPrice: Money
  discountAmount: Money
  totalAmount: Money
  couponCode: string | null
}

export interface Order {
  id: Id
  orderNo: string
  status: OrderStatus
  courseId: Id
  courseSlug: string
  courseTitle: string
  listPrice: Money
  discountAmount: Money
  totalAmount: Money
  refundedAmount: Money
  couponCode: string | null
  currency: 'BDT'
  expiresAt: IsoDate
  paidAt: IsoDate | null
  createdAt: IsoDate
  enrolled: boolean
  payments: {
    id: Id
    tranId: string
    amount: Money
    status: PaymentStatus
    method: PaymentMethod
    /** Manual bKash: the number the student paid from, and the transaction id they gave. */
    payerAccount: string | null
    transactionId: string | null
    cardType: string | null
    failureReason: string | null
    requiresReview: boolean
    initiatedAt: IsoDate
    validatedAt: IsoDate | null
    failedAt: IsoDate | null
  }[]
  refunds: {
    id: Id
    amount: Money
    status: RefundStatus
    method: 'GATEWAY' | 'MANUAL'
    requestedAt: IsoDate
    completedAt: IsoDate | null
  }[]
}

export interface OrderSummary {
  id: Id
  orderNo: string
  status: OrderStatus
  courseId: Id
  courseTitle: string
  totalAmount: Money
  refundedAmount: Money
  paymentStatus: PaymentStatus | null
  createdAt: IsoDate
  paidAt: IsoDate | null
  expiresAt: IsoDate
}

export const checkCoupon = (courseId: Id, code: string) =>
  request<Quote>('/coupons/check', { method: 'POST', body: { courseId, code } })

export const createOrder = (
  body: { courseId: Id; expectedPrice: number; couponCode?: string },
  idempotencyKey: string,
) => request<Order>('/orders', { method: 'POST', body, idempotencyKey })

export const payOrder = (id: Id, idempotencyKey: string) =>
  request<{ gatewayUrl: string }>(`/orders/${id}/pay`, {
    method: 'POST',
    body: {},
    idempotencyKey,
  })

/** Only the methods the Super Admin switched on. */
export const paymentMethods = () =>
  request<{ bkash: BkashAccount | null; sslcommerz: boolean }>('/payment-methods')

export const payBkash = (
  id: Id,
  body: { payerNumber: string; transactionId: string },
  idempotencyKey: string,
) => request<Order>(`/orders/${id}/bkash`, { method: 'POST', body, idempotencyKey })

export const getOrder = (id: Id) => request<Order>(`/orders/${id}`)

export const myOrders = (query: { status?: string; page?: number; pageSize?: number } = {}) =>
  request<Page<OrderSummary>>('/me/orders', { query })
