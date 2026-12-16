'use client'

import { useEffect } from 'react'
import { track } from '@/lib/analytics'
import type { EventName } from '@/lib/api/endpoints/analytics'

/** Fires one analytics event when mounted (course_view, lesson_view, checkout_start…). */
export function TrackEvent({
  name,
  courseId,
  nodeId,
}: {
  name: EventName
  courseId?: string
  nodeId?: string
}) {
  useEffect(() => {
    track(name, { courseId, nodeId })
  }, [name, courseId, nodeId])
  return null
}
