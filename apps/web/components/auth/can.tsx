'use client'

import type { PermissionKey } from '@shikhi/shared'
import type { ReactNode } from 'react'
import { useCan } from '@/lib/auth/use-can'

/**
 * Renders its children only for people with the menu permission (W3-32…35), or who may open the page
 * `open`. Actions they can't take are simply not drawn; the API refuses them anyway.
 */
export function Can({
  perm,
  open,
  children,
}: {
  perm?: PermissionKey
  open?: string
  children: ReactNode
}) {
  const c = useCan()
  if (perm && !c.can(perm)) return null
  if (open && !c.canOpen(open)) return null
  return children
}
