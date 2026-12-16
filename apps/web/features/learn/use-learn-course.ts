'use client'

import { useQuery } from '@tanstack/react-query'
import { getCourse, getCourseOutline } from '@/lib/api/endpoints/catalog'
import { courseProgress, type ProgressNode } from '@/lib/api/endpoints/learning'
import { isApiError } from '@/lib/api/errors'
import { courseRole } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'

export type LearnState = ReturnType<typeof useLearnCourse>

/**
 * Course + outline for the learning area. Students get their progress tree; course teachers and platform admins
 * get the outline in preview mode (W2-12: nothing they do is counted).
 */
export function useLearnCourse(slug: string) {
  const { user, status } = useSession()
  const course = useQuery({
    queryKey: ['catalog', 'course', slug, 'learn'],
    queryFn: () => getCourse(slug),
    enabled: status === 'authenticated',
  })
  const preview =
    !!course.data && (user?.role === 'PLATFORM_ADMIN' || !!courseRole(user, course.data.id))
  const progress = useQuery({
    queryKey: ['learning', 'progress', course.data?.id],
    queryFn: () => courseProgress(course.data!.id),
    enabled: !!course.data && !preview,
  })
  const outline = useQuery({
    queryKey: ['catalog', 'outline', slug, 'learn'],
    queryFn: () => getCourseOutline(slug),
    enabled: preview,
  })
  const tree: ProgressNode[] | undefined = preview
    ? outline.data?.map(function strip(n): ProgressNode {
        return { ...n, status: null, completedAt: null, children: n.children.map(strip) }
      })
    : progress.data?.tree
  const ended = isApiError(progress.error) && progress.error.code === 'NOT_ENROLLED'
  const notEnrolled = isApiError(progress.error) && progress.error.status === 404
  return {
    course: course.data,
    tree,
    progress: progress.data,
    preview,
    ended,
    notEnrolled,
    loading:
      status === 'loading' || course.isPending || (!tree && !progress.isError && !outline.isError),
    error: course.error ?? (ended || notEnrolled ? null : (progress.error ?? outline.error)),
    retry: () => {
      course.refetch()
      if (preview) outline.refetch()
      else progress.refetch()
    },
  }
}
