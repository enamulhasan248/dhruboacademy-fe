'use client'

import { useQuery } from '@tanstack/react-query'
import { myCourses, type MyCourse } from '@/lib/api/endpoints/learning'
import { useSession } from '@/lib/auth/session'

/** Signed-in user's enrollments by course id (cards show "Continue" instead of the price). */
export function useOwned(): Map<string, MyCourse> {
  const { status } = useSession()
  const q = useQuery({
    queryKey: ['learning', 'myCourses'],
    queryFn: myCourses,
    enabled: status === 'authenticated',
  })
  return new Map((q.data ?? []).map((e) => [e.courseId, e]))
}

export function ownedProps(e: MyCourse | undefined, slug: string) {
  if (!e) return {}
  return {
    href: e.lastNodeId ? `/learn/${slug}/${e.lastNodeId}` : `/learn/${slug}`,
    owned: {
      percent: e.progressPercent,
      done: e.lessonsDone,
      total: e.lessonsTotal,
      ended: e.status !== 'ACTIVE',
    },
  }
}
