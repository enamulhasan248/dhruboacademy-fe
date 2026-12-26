import { request } from '../client'
import type { AuthUser, Id, IsoDate, Locale, Page } from '../types'

export interface Review {
  id: Id
  rating: number
  body: string | null
  status: 'VISIBLE' | 'HIDDEN'
  author: { fullName: string }
  course: { id: Id; slug: string; title: string }
  createdAt: IsoDate
  updatedAt: IsoDate
  hiddenReason?: string | null
}

export interface Certificate {
  certificateNo: string
  studentName: string
  courseTitle: string
  courseSlug: string
  language: Locale
  teachers: string[]
  completedAt: IsoDate
}

export interface PresignedUpload {
  assetId: Id
  upload: {
    kind: 's3-post'
    post: { url: string; fields: Record<string, string>; expiresAt: IsoDate }
  }
}

export const listReviews = (query: {
  courseId?: Id
  minRating?: number
  page?: number
  pageSize?: number
}) => request<Page<Review>>('/reviews', { query })
export const myReview = (courseId: Id) => request<Review | null>(`/me/reviews/${courseId}`)
export const saveReview = (courseId: Id, body: { rating: number; body?: string }) =>
  request<Review>(`/me/reviews/${courseId}`, { method: 'PUT', body })

/** Email or phone: at least one (the API stores phone as +8801…). */
export const sendContact = (body: {
  name: string
  email?: string
  phone?: string
  message: string
  locale: Locale
  /** Also given to the Meta Pixel, so the message counts once. */
  eventId: string
}) => request<void>('/contact', { method: 'POST', body })

export const certificate = (courseId: Id) =>
  request<Certificate>(`/me/courses/${courseId}/certificate`)

export const avatarUpload = (file: { filename: string; mimeType: string; sizeBytes: number }) =>
  request<PresignedUpload>('/me/avatar', { method: 'POST', body: file })
export const avatarComplete = (assetId: Id) =>
  request<AuthUser>(`/me/avatar/${assetId}/complete`, { method: 'POST', body: {} })

/** Browser → S3 directly with the presigned POST (the API never streams bytes). */
export async function putToStorage(
  upload: PresignedUpload['upload'],
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  const form = new FormData()
  for (const [k, v] of Object.entries(upload.post.fields)) form.append(k, v)
  form.append('file', file)
  // XHR, not fetch: fetch has no upload progress events.
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', upload.post.url)
    xhr.upload.onprogress = (e) =>
      e.lengthComputable && onProgress?.(Math.round((100 * e.loaded) / e.total))
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`upload ${xhr.status}`)))
    xhr.onerror = () => reject(new Error('upload network error'))
    xhr.send(form)
  })
}
