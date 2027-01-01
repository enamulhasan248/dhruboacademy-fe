import { request } from '../client'
import type {
  Id,
  IsoDate,
  Locale,
  Money,
  Page,
  PaymentStatus,
  PublicDetailsBody,
  SubjectRow,
  UserRole,
  UserStatus,
} from '../types'
import type { BkashAccount, Order, PaymentMethod } from './commerce'
import type {
  AuditQuery,
  AuditRow,
  Coupon,
  CouponInput,
  CourseTeacher,
  DeletedBatch,
  StudioCourse,
} from './studio'
import type { Review } from './community'

type Q = Record<string, string | number | boolean | undefined>
const get = <T>(path: string, query?: Q) => request<T>(path, { query })
const post = <T>(path: string, body: unknown = {}, idempotencyKey?: string) =>
  request<T>(path, { method: 'POST', body, idempotencyKey })

// ---- People (A-01, A-02) ----
export interface UserRow {
  id: Id
  email: string
  fullName: string
  role: UserRole
  status: UserStatus
  preferredLocale: Locale
  emailVerifiedAt: IsoDate | null
  lastLoginAt: IsoDate | null
  createdAt: IsoDate
}
export interface UserDetail extends UserRow {
  isSuperAdmin: boolean
  bio: string | null
  headline: string | null
  avatarUrl: string | null
  statusReason: string | null
  mustChangePassword: boolean
  tempPasswordExpiresAt: IsoDate | null
  lockedUntil: IsoDate | null
  courseRoles: { courseId: Id; role: 'TEACHER' | 'COURSE_ADMIN' }[]
  recentSignIns: {
    eventType: string
    success: boolean
    failureReason: string | null
    ip: string | null
    createdAt: IsoDate
  }[]
}
export const users = (q: Q) => get<Page<UserRow>>('/admin/users', q)
export const user = (id: Id) => get<UserDetail>(`/admin/users/${id}`)
export const userHistory = (id: Id, q: AuditQuery) =>
  get<Page<AuditRow>>(`/admin/users/${id}/history`, { ...q })
export const setUserStatus = (
  id: Id,
  action: 'suspend' | 'reactivate' | 'deactivate',
  reason: string,
) => post<UserDetail>(`/admin/users/${id}/${action}`, { reason })
export const resetUserPassword = (id: Id, mode: 'email' | 'temp') =>
  post<{ tempPassword?: string } | null>(`/admin/users/${id}/reset-password`, { mode })
export const createTeacher = (body: {
  email: string
  fullName: string
  bio?: string
  headline?: string
  sendWelcome: boolean
}) => post<{ user: UserDetail; tempPassword: string }>('/admin/teachers', body)

// ---- Courses (A-03, A-04, T-07) ----
export type AdminCourse = StudioCourse & {
  courseAdmin: { id: Id; fullName: string; email?: string }
  students?: number
  teachers?: CourseTeacher[]
}
export const adminCourses = (q: Q) => get<Page<AdminCourse>>('/admin/courses', q)
export const adminCourse = (id: Id) => get<AdminCourse>(`/admin/courses/${id}`)
export const reassignAdmin = (id: Id, userId: Id, reason: string) =>
  request<AdminCourse>(`/admin/courses/${id}/admin`, { method: 'PUT', body: { userId, reason } })
export const savePublicDetails = (courseId: Id, body: PublicDetailsBody) =>
  request<AdminCourse>(`/admin/courses/${courseId}/public-details`, { method: 'PUT', body })

/** Subjects, the hidden ones too. Every write answers with the whole list. */
export const adminSubjects = () => get<SubjectRow[]>('/admin/subjects')
export type SubjectInput = Pick<SubjectRow, 'name' | 'colour' | 'art'>
export const createSubject = (body: SubjectInput) => post<SubjectRow[]>('/admin/subjects', body)
export const updateSubject = (id: Id, body: Partial<SubjectInput> & { isActive?: boolean }) =>
  request<SubjectRow[]>(`/admin/subjects/${id}`, { method: 'PATCH', body })
/** `ids`: every subject once, in the new order. */
export const orderSubjects = (ids: Id[]) =>
  request<SubjectRow[]>('/admin/subjects/order', { method: 'PUT', body: { ids } })

export const adminDeleted = (courseId?: Id) =>
  get<(DeletedBatch & { courseId: Id })[]>('/admin/deleted', { courseId })
export const restoreNode = (id: Id, reason: string) =>
  post<unknown>(`/admin/nodes/${id}/restore`, { reason })
export const declineRestore = (id: Id, reason: string) =>
  post<unknown>(`/admin/restore-requests/${id}/decline`, { reason })

export interface EnrollmentRow {
  id: Id
  user: { id: Id; fullName: string; email: string }
  course: { id: Id; title: string; slug: string }
  status: 'ACTIVE' | 'REVOKED'
  source: string
  orderId: Id | null
  grantReason: string | null
  grantedAt: IsoDate
  revokedAt: IsoDate | null
  revokeReason: string | null
  completedAt: IsoDate | null
  lastAccessedAt: IsoDate | null
}
export const enrollments = (q: Q) => get<Page<EnrollmentRow>>('/admin/enrollments', q)
export const grantStudents = (q: string) =>
  get<{ id: Id; fullName: string; email: string }[]>('/admin/enrollments/students', { q })
export const grantCourses = (q: string) =>
  get<{ id: Id; title: string; status: AdminCourse['status'] }[]>('/admin/enrollments/courses', {
    q,
  })
export const grantAccess = (userId: Id, courseId: Id, reason: string) =>
  post<EnrollmentRow>('/admin/enrollments', { userId, courseId, reason })
export const revokeAccess = (id: Id, reason: string) =>
  post<EnrollmentRow>(`/admin/enrollments/${id}/revoke`, { reason })

// ---- Money (A-05, A-06, A-08) ----
export interface AdminOrderRow {
  id: Id
  orderNo: string
  status: Order['status']
  user: { id: Id; fullName: string; email: string }
  courseId: Id
  courseTitle: string
  totalAmount: Money
  refundedAmount: Money
  couponCode: string | null
  paymentStatus: PaymentStatus | null
  createdAt: IsoDate
  paidAt: IsoDate | null
}
export type AdminOrder = Order & {
  user: { id: Id; fullName: string; email: string }
  attribution: { channel: string; utmCampaign: string | null } | null
  coupon: { couponId: Id; status: string } | null
  earnings: {
    teacherId: Id
    entryType: string
    baseAmount: Money
    sharePercent: string | null
    amount: Money
    createdAt: IsoDate
  }[]
  ledger: {
    id: string
    txnType: string
    debit: string
    credit: string
    amount: Money
    teacherId: Id | null
    occurredAt: IsoDate
  }[]
  gatewayEvents: {
    id: string
    eventType: string
    tranId: string | null
    gatewayStatus: string | null
    amount: Money | null
    signatureValid: boolean | null
    processingOutcome: string | null
    processingError: string | null
    receivedAt: IsoDate
    payload: unknown
  }[]
}
export const adminOrders = (q: Q) => get<Page<AdminOrderRow>>('/admin/orders', q)
export const adminOrder = (id: Id) => get<AdminOrder>(`/admin/orders/${id}`)

export interface PaymentRow {
  id: Id
  orderId: Id
  orderNo: string
  orderStatus: string
  courseTitle: string
  userId: Id
  student: { id: Id; fullName: string; email: string }
  tranId: string
  method: PaymentMethod
  payerAccount: string | null
  transactionId: string | null
  amount: Money
  refunded: Money
  status: PaymentStatus
  riskLevel: string | null
  riskTitle: string | null
  requiresReview: boolean
  reviewNote: string | null
  failureReason: string | null
  initiatedAt: IsoDate
  validatedAt: IsoDate | null
}
export type PaymentTab = 'review' | 'duplicates' | 'stuck' | 'failed'
export const payments = (tab: PaymentTab, page = 1) =>
  get<Page<PaymentRow>>('/admin/payments', { tab, page, pageSize: 20 })
export const reviewPayment = (id: Id, decision: 'release' | 'refuse', note: string) =>
  post<unknown>(`/admin/payments/${id}/${decision}`, { note })

// ---- Payment methods (Super Admin only, D-059) ----
export type BkashSettings = BkashAccount & { enabled: boolean }
export interface PaymentMethodSettings {
  bkash: BkashSettings
  sslcommerz: { enabled: boolean; connected: boolean }
}
export const paymentMethodSettings = () => get<PaymentMethodSettings>('/admin/payment-methods')
export const saveBkash = (body: BkashSettings) =>
  request<PaymentMethodSettings>('/admin/payment-methods/bkash', { method: 'PUT', body })

/** Meta & Google page (D-060, Super Admin only). The access token is write-only. */
export interface MarketingSettings {
  enabled: boolean
  pixelId: string
  hasToken: boolean
  testEventCode: string
  domainCode: string
  googleCode: string
}
export const marketingSettings = () => get<MarketingSettings>('/admin/marketing')
/** An empty `accessToken` keeps the saved one. */
export const saveMarketing = (
  body: Omit<MarketingSettings, 'hasToken'> & { accessToken: string },
) => request<MarketingSettings>('/admin/marketing', { method: 'PUT', body })
export const testMarketing = () =>
  request<{ sent: boolean; error: string | null }>('/admin/marketing/test', { method: 'POST' })

export interface RefundRow {
  id: Id
  orderId: Id
  orderNo: string
  orderStatus: string
  paymentId: Id
  amount: Money
  method: 'GATEWAY' | 'MANUAL'
  status: string
  reason: string
  revokeAccess: boolean
  overrideWindow: boolean
  externalReference: string | null
  gatewayRefundRef: string | null
  requestedAt: IsoDate
  completedAt: IsoDate | null
  refundedTotal: Money
}
export const refunds = (q: Q) => get<Page<RefundRow>>('/admin/refunds', q)
export const createRefund = (
  body: {
    orderId: Id
    paymentId?: Id
    amount: number
    reason: string
    method: 'GATEWAY' | 'MANUAL'
    revokeAccess?: boolean
    overrideWindow?: boolean
    overrideReason?: string
    externalReference?: string
  },
  key: string,
) => post<RefundRow>('/admin/refunds', body, key)
export const completeRefund = (id: Id, externalReference: string, key: string) =>
  post<RefundRow>(`/admin/refunds/${id}/complete`, { externalReference }, key)
export const cancelRefund = (id: Id, key: string) =>
  post<RefundRow>(`/admin/refunds/${id}/cancel`, {}, key)

export const adminCoupons = (q: Q) => get<Page<Coupon>>('/admin/coupons', q)
export const createAdminCoupon = (body: CouponInput & { courseId?: Id | null }) =>
  post<Coupon>('/admin/coupons', body)
export const updateAdminCoupon = (
  id: Id,
  body: { isActive?: boolean; maxRedemptions?: number; endsAt?: string },
) => request<Coupon>(`/admin/coupons/${id}`, { method: 'PATCH', body })

export interface ShareRow {
  id: Id
  courseId: Id
  courseTitle: string
  teacherId: Id
  teacherName: string
  sharePercent: string
  effectiveFrom: IsoDate
  effectiveTo: IsoDate | null
  note: string | null
  current: boolean
}
export const shares = (courseId?: Id) => get<ShareRow[]>('/admin/revenue-shares', { courseId })
export const setShare = (body: {
  courseId: Id
  teacherId: Id
  sharePercent: number
  note?: string
}) => post<ShareRow[]>('/admin/revenue-shares', body)

export interface Balance {
  teacherId: Id
  fullName: string
  earned: string
  paidOut: string
  balance: string
}
export const balances = () => get<Balance[]>('/admin/payouts')
export const teacherMoney = (id: Id) =>
  get<import('./studio').Earnings>(`/admin/payouts/teachers/${id}`)
export const recordPayout = (
  body: { teacherId: Id; amount: number; method: string; reference?: string; note?: string },
  key: string,
) => post<unknown>('/admin/payouts', body, key)
export const cancelPayout = (id: Id, reason: string) =>
  post<unknown>(`/admin/payouts/${id}/cancel`, { reason })
export const adjustEarning = (body: {
  teacherId: Id
  courseId: Id
  amount: number
  note: string
}) => post<unknown>('/admin/earnings/adjustments', body)

export interface Ledger {
  balances: {
    account: string
    teacherId: Id | null
    debits: string
    credits: string
    balance: string
  }[]
  reconciliation: { check: string; operational: string; ledger: string; ok: boolean }[]
  entries: Page<{
    id: string
    txnRef: string
    txnType: string
    debit: string
    credit: string
    amount: Money
    orderId: Id | null
    teacherId: Id | null
    occurredAt: IsoDate
  }>
}
export const ledger = (page = 1) => get<Ledger>('/admin/ledger', { page, pageSize: 50 })

// ---- Analytics (A-07, #1–#12) ----
export interface Period {
  from?: string
  to?: string
  courseId?: string
}
export interface Kpis {
  visits: number
  signups: number
  paidOrders: number
  revenue: Money
  refunds: Money
  netRevenue: Money
  paymentFailureRate: number
}
export interface SalesRow {
  paidOrders: number
  revenue: Money
  refunds: Money
  net: Money
}
export interface SourceRow {
  channel: string
  campaign: string
  visits: number
  uniqueVisitors: number
  signups: number
  checkouts: number
  paidOrders: number
  revenue: Money
  adSpend: Money
  signupRate: number
  costPerAcquisition: Money | null
}
export interface Overview {
  period: { from: string; to: string }
  current: Kpis
  previous: Kpis
  revenueByDay: (SalesRow & { day: string })[]
  topCourses: (SalesRow & { courseId: Id; title: string | null })[]
  topSources: SourceRow[]
  needsAttention: { paymentsToReview: number; stuckPayments: number }
  computedAt: IsoDate | null
}
export interface Acquisition {
  period: { from: string; to: string }
  bySource: SourceRow[]
  byDay: { day: string; visits: number; signups: number }[]
}
export interface CourseReport {
  period: { from: string; to: string }
  courses: {
    courseId: Id
    title: string | null
    timeOnPage: { pageViews: number; avgEngagedSeconds: number }
    funnel: {
      views: number
      signups: number
      checkouts: number
      paid: number
      viewToPaidRate: number
    }
  }[]
  chapters?: {
    chapterId: Id
    title: string
    lessons: number
    enrolled: number
    started: number
    completed: number
    completionRate: number
    dropOffRate: number
  }[]
  quiz?: {
    quizzes: { quizId: Id; title: string; attempts: number; passed: number; passRate: number }[]
    mostFailedQuestions: {
      questionId: Id
      quizId: Id
      prompt: unknown
      wrong: number
      answered: number
      wrongRate: number
    }[]
  }
}
export interface Sales {
  period: { from: string; to: string }
  byCourse: (SalesRow & { courseId: Id; title: string | null })[]
  byDay: (SalesRow & { day: string })[]
  bySource: (SalesRow & { channel: string })[]
  payments: {
    paymentFailureRate: number
    abandonedCheckoutRate: number
    failed: number
    paid: number
    checkouts: number
    abandoned: number
  }
  repeatPurchase: { buyers: number; repeatBuyers: number; rate: number }
}
export interface Engagement {
  period: { from: string; to: string }
  weeklyActiveStudents: { weekStarting: string; students: number }[]
  teacherActivity: { teacherId: Id; fullName: string | null; actions: Record<string, number> }[]
  searchTerms: { term: string; searches: number; zeroResultSearches: number; avgResults: number }[]
}
const period = (p: Period) => ({ ...p }) as Q
export const overview = (p: Period) => get<Overview>('/admin/analytics/overview', period(p))
export const acquisition = (p: Period) =>
  get<Acquisition>('/admin/analytics/acquisition', period(p))
export const courseReport = (p: Period) => get<CourseReport>('/admin/analytics/courses', period(p))
export const sales = (p: Period) => get<Sales>('/admin/analytics/sales', period(p))
export const engagement = (p: Period) => get<Engagement>('/admin/analytics/engagement', period(p))

export interface AdSpend {
  id: Id
  spendDate: string
  channel: string
  campaign: string
  amount: Money
  note: string | null
}
export const adSpend = (p: Period) => get<AdSpend[]>('/admin/ad-spend', period(p))
export const addAdSpend = (body: {
  spendDate: string
  channel: string
  campaign?: string
  amount: number
  note?: string
}) => post<AdSpend>('/admin/ad-spend', body)
export const deleteAdSpend = (id: Id) =>
  request<void>(`/admin/ad-spend/${id}`, { method: 'DELETE' })

// ---- System ----
export interface Setting {
  key: string
  value: string | number
  description: string | null
  editable: boolean
  bounds: { min: number; max: number } | null
  updatedAt: IsoDate
}
export const settings = () => get<Setting[]>('/admin/settings')
export const setSetting = (key: string, value: number, reason: string) =>
  request<Setting>(`/admin/settings/${key}`, { method: 'PATCH', body: { value, reason } })

export const audit = (q: AuditQuery) => get<Page<AuditRow>>('/admin/audit', { ...q })

export interface Jobs {
  queues: { name: string; counts: Record<string, number> }[]
  deadLetter: {
    queue: string
    id: string
    name: string
    failedReason: string
    attemptsMade: number
    finishedOn: IsoDate | null
  }[]
  outbox: {
    pending: number
    oldestPendingAt: IsoDate | null
    backlogSeconds: number
    failed: number
  }
  lastBackup: Record<string, unknown> | null
  lastLedgerCheck: Record<string, unknown> | null
}
export const jobs = () => get<Jobs>('/admin/jobs')
export const retryJob = (queue: string, id: string) =>
  post<unknown>(`/admin/jobs/${queue}/${id}/retry`)

export const sharing = () =>
  get<
    {
      user: { id: Id; fullName?: string; email?: string }
      distinctIps: number
      urlRequests: number
      lastSeen: IsoDate
    }[]
  >('/admin/monitoring/sharing')
export const signIns = () =>
  get<{ eventType: string; email: string | null; count: number; lastAt: IsoDate }[]>(
    '/admin/monitoring/sign-ins',
  )
export const emails = () =>
  get<{
    byStatus: Record<string, number>
    problems: {
      id: string
      template: string
      recipient: string
      status: string
      attempts: number
      lastError: string | null
      queuedAt: IsoDate
    }[]
  }>('/admin/monitoring/emails')

export interface ContactRow {
  id: Id
  name: string
  /** One or both: the form takes email or phone. */
  email: string | null
  phone: string | null
  message: string
  locale: Locale
  userId: Id | null
  status: 'NEW' | 'HANDLED'
  createdAt: IsoDate
  handledAt: IsoDate | null
}
export const contactMessages = (q: Q) => get<Page<ContactRow>>('/admin/contact-messages', q)
export const handleContact = (id: Id) => post<ContactRow>(`/admin/contact-messages/${id}/handle`)

export const adminReviews = (q: Q) => get<Page<Review>>('/admin/reviews', q)
export const hideReview = (id: Id, reason: string) =>
  post<Review>(`/admin/reviews/${id}/hide`, { reason })
export const showReview = (id: Id) => post<Review>(`/admin/reviews/${id}/show`)
