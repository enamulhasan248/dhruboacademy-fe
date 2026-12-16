'use client'

import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { useWorkspace } from './use-workspace'

/** Course-admin tabs: a plain teacher gets the ordinary 404 (D-011), same as the API. */
export function CourseAdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin } = useWorkspace()
  if (!isAdmin) notFound()
  return children
}
