'use client'

import type { PermissionKey } from '@shikhi/shared'
import { can, canOpen } from './permissions'
import { useSession } from './session'

/**
 * Menu permissions in components (W3-32…35): `can(key)` hides an action the person may not take,
 * `canOpen(path)` hides links to pages they may not open. UX only; the API checks every request.
 */
export function useCan() {
  const { user } = useSession()
  return {
    user,
    can: (key: PermissionKey) => can(user, key),
    canOpen: (path: string) => canOpen(user, path),
  }
}
