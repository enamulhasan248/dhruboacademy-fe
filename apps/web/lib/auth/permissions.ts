// UX-only access rules (Brief §2.6). The API enforces the real checks (X-04).
import type { AuthUser, CourseRole } from '@/lib/api/types'

/** Route areas. Hidden areas render the ordinary 404 to anyone below them (D-011). */
export type Area = 'public' | 'account' | 'studio' | 'admin'

export function canAccess(user: AuthUser | null, area: Area): boolean {
  switch (area) {
    case 'public':
      return true
    case 'account':
      return !!user
    case 'studio':
      return user?.role === 'TEACHER' || user?.role === 'PLATFORM_ADMIN'
    case 'admin':
      return user?.role === 'PLATFORM_ADMIN'
  }
}

/** Studio and admin must never reveal themselves: no login redirect, just 404 (Brief §2.6 rule 4). */
export const isHiddenArea = (area: Area) => area === 'studio' || area === 'admin'

export function courseRole(user: AuthUser | null, courseId: string): CourseRole | null {
  return user?.courseRoles.find((r) => r.courseId === courseId)?.role ?? null
}

export const isCourseAdmin = (user: AuthUser | null, courseId: string) =>
  courseRole(user, courseId) === 'COURSE_ADMIN'

/** One login for all roles; each lands in its own area (Brief W1-11, W2-01). */
export function homePath(user: AuthUser): string {
  if (user.role === 'PLATFORM_ADMIN') return '/admin'
  if (user.role === 'TEACHER') return user.mustChangePassword ? '/first-login' : '/studio'
  return '/account'
}

/**
 * Where to go after login: the page the user came from if they may open it, else their home.
 * Only same-site relative paths are accepted (no open redirect).
 */
export function afterLoginPath(user: AuthUser, returnTo: string | null | undefined): string {
  if (user.mustChangePassword) return '/first-login'
  if (
    !returnTo ||
    !returnTo.startsWith('/') ||
    returnTo.startsWith('//') ||
    returnTo.includes('\\')
  ) {
    return homePath(user)
  }
  const area: Area = returnTo.startsWith('/admin')
    ? 'admin'
    : returnTo.startsWith('/studio')
      ? 'studio'
      : 'public'
  return canAccess(user, area) ? returnTo : homePath(user)
}

/** View switcher entries in the avatar menu (Brief §2.6 rule 2), excluding the shared student items. */
export function switcherViews(user: AuthUser | null): ('admin' | 'studio' | 'student')[] {
  if (user?.role === 'PLATFORM_ADMIN') return ['admin', 'studio', 'student']
  if (user?.role === 'TEACHER') return ['studio', 'student']
  return []
}
