import { request } from '../client'
import type {
  ContentKind,
  CourseExtras,
  CourseStatus,
  Id,
  IsoDate,
  Locale,
  MediaKind,
  MediaStatus,
  Money,
  NodeStatus,
  NodeType,
  Page,
  QuestionType,
  RichText,
  SubjectRef,
} from '../types'
import type { PresignedUpload } from './community'

// ---- Courses (T-02, CA-01…CA-04) ----
export type StudioRole = 'TEACHER' | 'COURSE_ADMIN' | 'PLATFORM_ADMIN'
export interface StudioCourse extends CourseExtras {
  id: Id
  slug: string
  title: string
  subtitle: string | null
  overview: RichText | null
  language: Locale
  price: Money
  currency: 'BDT'
  status: CourseStatus
  thumbnailMediaId: Id | null
  /** Also when the subject is hidden; its name is then only in the admin list. */
  subjectId: Id | null
  offlineStudents: number
  hashtags: string[]
  courseAdminId: Id
  publishedAt: IsoDate | null
  deletedAt: IsoDate | null
  lockVersion: number
  createdAt: IsoDate
  updatedAt: IsoDate
  myRole: StudioRole | null
  students?: number
}

export const myStudioCourses = () => request<StudioCourse[]>('/studio/courses')
export const studioCourse = (id: Id) => request<StudioCourse>(`/studio/courses/${id}`)
export const createCourse = (body: {
  title: string
  slug?: string
  subtitle?: string
  overview?: RichText
  hashtags?: string[]
}) => request<StudioCourse>('/courses', { method: 'POST', body })
export const updateCourse = (
  id: Id,
  body: {
    lockVersion: number
    title?: string
    subtitle?: string
    overview?: RichText
    thumbnailMediaId?: Id
    subjectId?: Id | null
    slug?: string
    hashtags?: string[]
    price?: number
  },
) => request<StudioCourse>(`/courses/${id}`, { method: 'PATCH', body })
/** The subjects a course may get: the shown ones. */
export const studioSubjects = () => request<SubjectRef[]>('/studio/subjects')
export const publishCourse = (id: Id) =>
  request<StudioCourse>(`/courses/${id}/publish`, { method: 'POST', body: {} })
export const unpublishCourse = (id: Id, reason?: string) =>
  request<StudioCourse>(`/courses/${id}/unpublish`, { method: 'POST', body: { reason } })
export const deleteCourse = (id: Id, reason: string) =>
  request<void>(`/courses/${id}`, { method: 'DELETE', body: { reason } })

export interface CourseTeacher {
  userId: Id
  fullName: string
  email: string
  status: 'ACTIVE' | 'REMOVED'
  isCourseAdmin: boolean
  addedAt: IsoDate
  removedAt: IsoDate | null
}
export const courseTeachers = (id: Id) => request<CourseTeacher[]>(`/courses/${id}/teachers`)
export const addTeacher = (id: Id, userId: Id) =>
  request<CourseTeacher[]>(`/courses/${id}/teachers`, { method: 'POST', body: { userId } })
export const removeTeacher = (id: Id, userId: Id) =>
  request<CourseTeacher[]>(`/courses/${id}/teachers/${userId}`, { method: 'DELETE' })
export const searchTeachers = (q: string) =>
  request<{ id: Id; fullName: string; email: string }[]>('/studio/teachers', { query: { q } })

export interface Coupon {
  id: Id
  code: string
  courseId: Id | null
  discountType: 'PERCENT' | 'FIXED'
  discountValue: Money
  maxDiscountAmount: Money | null
  minOrderAmount: Money | null
  maxRedemptions: number | null
  perUserLimit: number
  activeRedemptions: number
  startsAt: IsoDate | null
  endsAt: IsoDate | null
  isActive: boolean
  description: string | null
  createdAt: IsoDate
}
export interface CouponInput {
  code: string
  discountType: 'PERCENT' | 'FIXED'
  discountValue: number
  maxDiscountAmount?: number
  minOrderAmount?: number
  maxRedemptions?: number
  perUserLimit?: number
  startsAt?: string
  endsAt?: string
  description?: string
}
export const courseCoupons = (id: Id) => request<Coupon[]>(`/courses/${id}/coupons`)
export const createCoupon = (id: Id, body: CouponInput) =>
  request<Coupon>(`/courses/${id}/coupons`, { method: 'POST', body })
export const updateCoupon = (
  couponId: Id,
  body: { isActive?: boolean; maxRedemptions?: number; endsAt?: string },
) => request<Coupon>(`/coupons/${couponId}`, { method: 'PATCH', body })

export interface AuditRow {
  id: string
  occurredAt: IsoDate
  table: string
  rowId: string
  operation: 'INSERT' | 'UPDATE' | 'DELETE'
  action: string | null
  courseId: Id | null
  targetUserId: Id | null
  changedColumns: string[] | null
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  actorType: 'USER' | 'SYSTEM' | 'DB_DIRECT'
  actorUserId: Id | null
  actorName: string | null
  actorRole: string | null
  reason: string | null
  source: string | null
  requestId: string | null
  ip: string | null
  dbUser?: string | null
}
export interface AuditQuery {
  page?: number
  pageSize?: number
  table?: string
  action?: string
  actor?: string
  actorType?: string
  from?: string
  to?: string
}
export const courseHistory = (id: Id, query: AuditQuery) =>
  request<Page<AuditRow>>(`/courses/${id}/history`, { query: { ...query } })

export interface CourseStudents {
  summary: { students: number; completed: number; completionRate: number }
  items: {
    studentName: string
    progressPercent: number
    lessonsDone: number
    lessonsTotal: number
    enrolledAt: IsoDate
    completedAt: IsoDate | null
    lastAccessedAt: IsoDate | null
  }[]
  page: number
  pageSize: number
  total: number
}
export const courseStudents = (id: Id, page = 1) =>
  request<CourseStudents>(`/courses/${id}/enrollments`, { query: { page, pageSize: 50 } })

// ---- Content tree (T-03…T-08) ----
export interface StudioNode {
  id: Id
  parentId: Id | null
  nodeType: NodeType
  depth: number
  sortKey: string
  title: string
  status: NodeStatus
  isFreePreview: boolean
  lockVersion: number
  hasDraft: boolean
  hasLive: boolean
  quizId: Id | null
  children: StudioNode[]
}
export const courseNodes = (courseId: Id) => request<StudioNode[]>(`/courses/${courseId}/nodes`)
export const createNode = (body: {
  courseId: Id
  parentId: Id | null
  nodeType: NodeType
  title: string
  sortKey: string
}) => request<StudioNode>('/nodes', { method: 'POST', body })
export const updateNode = (
  id: Id,
  body: {
    lockVersion: number
    title?: string
    parentId?: Id | null
    sortKey?: string
    isFreePreview?: boolean
  },
) => request<StudioNode>(`/nodes/${id}`, { method: 'PATCH', body })
export const publishNode = (id: Id) =>
  request<StudioNode>(`/nodes/${id}/publish`, { method: 'POST', body: {} })
export const publishNodes = (courseId: Id, nodeIds: Id[]) =>
  request<{ published: number; skipped: { id: Id; code: string }[] }>(
    `/courses/${courseId}/nodes/publish`,
    { method: 'POST', body: { nodeIds } },
  )
export const unpublishNode = (id: Id) =>
  request<StudioNode>(`/nodes/${id}/unpublish`, { method: 'POST', body: {} })
export const deleteNode = (id: Id) =>
  request<{ deleteBatchId: Id; count: number }>(`/nodes/${id}`, { method: 'DELETE' })

export interface Revision {
  id: Id
  revisionNo: number
  status: 'DRAFT' | 'PUBLISHED'
  title: string
  contentKind: ContentKind
  body: RichText | null
  mediaAssetId: Id | null
  estimatedMinutes: number | null
  lockVersion: number
  publishedAt: IsoDate | null
  updatedAt: IsoDate
  attachments: { mediaAssetId: Id; label: string | null; sortOrder: number }[]
}
export const nodeRevisions = (id: Id) =>
  request<{ draft: Revision | null; live: Revision | null }>(`/nodes/${id}/revisions`)
export interface DraftInput {
  lockVersion?: number
  title: string
  contentKind: ContentKind
  body?: RichText | null
  mediaAssetId?: Id | null
  estimatedMinutes?: number | null
  attachments?: { mediaAssetId: Id; label?: string }[]
}
export const saveDraft = (id: Id, body: DraftInput) =>
  request<Revision>(`/nodes/${id}/draft`, { method: 'POST', body })

export interface DeletedBatch {
  id: Id
  parentId: Id | null
  nodeType: NodeType
  title: string
  deletedAt: IsoDate
  deletedById: Id | null
  deletedByName: string | null
  deleteBatchId: Id
  count: number
  courseId?: Id
  restoreRequest: {
    id: Id
    status: 'REQUESTED' | 'RESTORED' | 'DECLINED'
    reason: string | null
    requestedBy: string
    createdAt: IsoDate
    resolutionNote: string | null
    resolvedAt: IsoDate | null
  } | null
}
export const deletedNodes = (courseId: Id) =>
  request<DeletedBatch[]>(`/courses/${courseId}/deleted`)
export const requestRestore = (nodeId: Id, reason?: string) =>
  request<unknown>(`/nodes/${nodeId}/restore-request`, { method: 'POST', body: { reason } })

// ---- Media (T-04) ----
export interface MediaAsset {
  id: Id
  courseId: Id | null
  kind: MediaKind
  provider: string
  originalFilename: string
  mimeType: string
  sizeBytes: number | null
  status: MediaStatus
  durationSeconds: number | null
  pageCount: number | null
  errorMessage: string | null
  createdAt: IsoDate
  /** Only in the course library list. */
  usedBy?: {
    nodeId: Id | null
    as: 'MAIN' | 'ATTACHMENT' | 'THUMBNAIL'
    revision: 'DRAFT' | 'PUBLISHED' | null
  }[]
}
export const courseMedia = (courseId: Id) => request<MediaAsset[]>(`/courses/${courseId}/media`)
export const deleteMedia = (id: Id) => request<void>(`/media/${id}`, { method: 'DELETE' })
export const createUpload = (body: {
  courseId: Id
  kind: MediaKind
  filename: string
  mimeType: string
  sizeBytes: number
}) => request<PresignedUpload>('/media/uploads', { method: 'POST', body })
export const completeUpload = (id: Id) =>
  request<MediaAsset>(`/media/uploads/${id}/complete`, { method: 'POST', body: {} })

// ---- Quiz builder (T-05) ----
export interface StudioQuestion {
  id: Id
  questionType: QuestionType
  prompt: RichText
  explanation: RichText | null
  mediaAssetId: Id | null
  points: string
  sortKey: string
  options: { id: Id; label: string; isCorrect: boolean; sortKey: string }[]
}
export interface StudioQuiz {
  id: Id
  nodeId: Id
  courseId: Id
  title: string
  status: NodeStatus
  passPercent: string
  shuffleQuestions: boolean
  shuffleOptions: boolean
  showCorrectAnswers: boolean
  timeLimitSeconds: number | null
  maxAttempts: number | null
  version: number
  lockVersion: number
  questions: StudioQuestion[]
  problems: { questionId: Id | null; problem: string }[]
}
export interface QuestionInput {
  questionType: QuestionType
  prompt: RichText
  explanation?: RichText | null
  points?: number
  sortKey: string
  options: { id?: Id; label: string; isCorrect: boolean; sortKey: string }[]
}
export const studioQuiz = (id: Id) => request<StudioQuiz>(`/studio/quizzes/${id}`)
export const updateQuizSettings = (
  id: Id,
  body: {
    lockVersion: number
    passPercent?: number
    shuffleQuestions?: boolean
    shuffleOptions?: boolean
    showCorrectAnswers?: boolean
    timeLimitSeconds?: number | null
    maxAttempts?: number | null
  },
) => request<StudioQuiz>(`/quizzes/${id}`, { method: 'PATCH', body })
export const addQuestion = (quizId: Id, body: QuestionInput) =>
  request<StudioQuiz>(`/quizzes/${quizId}/questions`, { method: 'POST', body })
export const updateQuestion = (id: Id, body: QuestionInput) =>
  request<StudioQuiz>(`/questions/${id}`, { method: 'PATCH', body })
export const removeQuestion = (id: Id) =>
  request<StudioQuiz>(`/questions/${id}`, { method: 'DELETE' })

// ---- Earnings (W2-19) ----
export interface Earnings {
  teacherId: Id
  earned: string
  paidOut: string
  balance: string
  shares: {
    courseId: Id
    courseTitle: string
    sharePercent: string
    effectiveFrom: IsoDate
    effectiveTo: IsoDate | null
  }[]
  earnings: {
    id: Id
    courseId: Id
    courseTitle: string
    orderId: Id | null
    refundId: Id | null
    entryType: string
    baseAmount: Money
    sharePercent: string | null
    amount: Money
    note: string | null
    createdAt: IsoDate
  }[]
  payouts: {
    id: Id
    teacherId: Id
    amount: Money
    method: string
    reference: string | null
    status: string
    paidAt: IsoDate
    note: string | null
    cancelledAt: IsoDate | null
    cancelReason: string | null
  }[]
}
export const myEarnings = () => request<Earnings>('/studio/earnings')

/** Stable public image URL for a course thumbnail (D-043). */
export const publicImage = (mediaId: Id | null) =>
  mediaId ? `${process.env.NEXT_PUBLIC_API_URL ?? '/api/v1'}/media/${mediaId}/public` : null
