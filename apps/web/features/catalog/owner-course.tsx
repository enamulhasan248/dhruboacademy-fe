'use client'

import { useQuery } from '@tanstack/react-query'
import { notFound } from 'next/navigation'
import { getCourse, getCourseOutline } from '@/lib/api/endpoints/catalog'
import type { CourseFaq } from '@/lib/api/types'
import { useSession } from '@/lib/auth/session'
import { PageSkeleton } from '@/components/ui/display'
import { QueryView } from '@/components/ui/query-view'
import { PageBody } from '@/components/kit/sections'
import { CourseView } from './course-view'

/**
 * W1-04 for a course that is not public (draft / unpublished): the API shows it only to its teachers, the
 * platform admin and enrolled students, so it is fetched in the browser with the user's token. Everyone else: 404.
 */
export function OwnerCourse({ slug, faq }: { slug: string; faq: CourseFaq[] }) {
  const { status } = useSession()
  const q = useQuery({
    queryKey: ['catalog', 'course', slug, 'private'],
    queryFn: async () => {
      const [course, outline] = await Promise.all([getCourse(slug), getCourseOutline(slug)])
      return { course, outline }
    },
    enabled: status === 'authenticated',
  })
  if (status === 'anonymous') notFound()
  if (status === 'loading')
    return (
      <PageBody>
        <PageSkeleton />
      </PageBody>
    )
  return (
    <QueryView
      query={q}
      loading={
        <PageBody>
          <PageSkeleton />
        </PageBody>
      }
    >
      {(d) => <CourseView course={d.course} outline={d.outline} faq={faq} />}
    </QueryView>
  )
}
