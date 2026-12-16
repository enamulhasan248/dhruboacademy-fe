import { request } from '../client'

export interface TouchBody {
  anonId: string
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  utmContent?: string
  utmTerm?: string
  fbclid?: string
  gclid?: string
  ttclid?: string
  referrer?: string
  landingPath: string
}

export type EventName =
  'page_view' | 'page_leave' | 'course_view' | 'lesson_view' | 'checkout_start' | 'search'

export interface AnalyticsEvent {
  eventUid: string
  name: EventName
  anonId: string
  occurredAt?: string
  pagePath?: string
  courseId?: string
  nodeId?: string
  engagedMs?: number
  properties?: Record<string, unknown>
}

export const touch = (body: TouchBody) =>
  request<void>('/analytics/touch', { method: 'POST', body })

export const sendEvents = (events: AnalyticsEvent[]) =>
  request<void>('/analytics/events', { method: 'POST', body: { events } })
