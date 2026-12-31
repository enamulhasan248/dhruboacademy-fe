'use client'

import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { getMarketing } from '@/lib/api/endpoints/site'
import { ButtonLink } from '@/components/ui/button'

/** The home page is on the student site; on the staff site `/` is the login page (D-066). */
export function ViewHomeLink({ children }: { children: ReactNode }) {
  const site = useQuery({ queryKey: ['marketing'], queryFn: getMarketing })
  return (
    <ButtonLink size="sm" icon="eye" href={site.data?.origin ?? '/'} target="_blank">
      {children}
    </ButtonLink>
  )
}
