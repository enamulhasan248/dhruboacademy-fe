'use client'

import { notFound } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { usePathname, useRouter } from '@/i18n/navigation'
import { canAccess, isHiddenArea, type Area } from '@/lib/auth/permissions'
import { useSession } from '@/lib/auth/session'

/**
 * Client-side gate for a route group's layout. UX only: the API enforces access (X-04).
 * - studio/admin: anyone below the role gets the ordinary 404, never a login redirect (Brief §2.6).
 * - account: visitors go to login and come back afterwards.
 */
export function RequireArea({
  area,
  fallback,
  children,
}: {
  area: Area
  fallback: ReactNode
  children: ReactNode
}) {
  const { status, user } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const allowed = canAccess(user, area)
  const toLogin = status === 'anonymous' && !allowed && !isHiddenArea(area)

  useEffect(() => {
    if (toLogin) router.replace({ pathname: '/login', query: { returnTo: pathname } })
  }, [toLogin, router, pathname])

  if (status === 'loading' || toLogin) return fallback
  if (!allowed) notFound()
  return children
}
