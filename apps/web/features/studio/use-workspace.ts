'use client'

import { useQuery } from '@tanstack/react-query'
import { useParams } from 'next/navigation'
import { studioCourse } from '@/lib/api/endpoints/studio'

/** The workspace course (W2-05), shared by every tab through the query cache. */
export function useWorkspace() {
  const { id } = useParams<{ id: string }>()
  const q = useQuery({ queryKey: ['studio', 'course', id], queryFn: () => studioCourse(id) })
  const role = q.data?.myRole
  return {
    id,
    query: q,
    course: q.data,
    isAdmin: role === 'COURSE_ADMIN' || role === 'PLATFORM_ADMIN',
  }
}
