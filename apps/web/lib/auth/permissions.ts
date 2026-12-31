// UX-only access rules (Brief §2.6). The API enforces the real checks (X-04).
import type { AuthUser, CourseRole } from '@/lib/api/types'
import type { PermissionKey } from '@shikhi/shared'

/** Route areas. Hidden areas render the ordinary 404 to anyone below them (D-011). */
export type Area = 'public' | 'account' | 'student' | 'studio' | 'admin'

export function canAccess(user: AuthUser | null, area: Area): boolean {
  switch (area) {
    case 'public':
      return true
    case 'account':
      return !!user
    case 'student':
      return user?.role === 'STUDENT' // staff only look at courses (D-055)
    case 'studio':
      // Admins never, only the Super Admin: course content is the teachers' (D-056).
      return user?.role === 'TEACHER' || !!user?.isSuperAdmin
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

/** Teachers and admins: they look at courses but never buy or learn (D-055). */
export const isStaff = (user: AuthUser | null) => !!user && user.role !== 'STUDENT'

/** Staff who may open every lesson of this course: admins and its own teachers. Other teachers: free previews. */
export const canPreview = (user: AuthUser | null, courseId: string) =>
  user?.role === 'PLATFORM_ADMIN' || !!courseRole(user, courseId)

/** Each role lands in its own area after login (Brief W1-11, W2-01). */
export function homePath(user: AuthUser): string {
  // An Admin without the dashboard permission lands on their account page, not a 404.
  if (user.role === 'PLATFORM_ADMIN')
    return can(user, 'admin.dashboard.view') ? '/admin' : '/admin/account'
  if (user.role === 'TEACHER') return user.mustChangePassword ? '/first-login' : '/studio'
  return '/account'
}

export const profilePath = (user: AuthUser) =>
  user.role === 'PLATFORM_ADMIN'
    ? '/admin/account'
    : user.role === 'TEACHER'
      ? '/studio/account'
      : '/account/profile'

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
      : /^\/(account|checkout)/.test(returnTo)
        ? 'student'
        : 'public'
  return canAccess(user, area) ? returnTo : homePath(user)
}

// ---- Menu permissions (W3-32…35). UX only: the API's PermissionGuard is the real check. ----

/** Same rule as the API (permissions.service allows): only the Super Admin has both areas; Admins have no studio permissions; they use the `admin.*` ones. */
export function can(user: AuthUser | null, key: PermissionKey): boolean {
  if (!user) return false
  if (user.isSuperAdmin) return true
  if (user.role === 'PLATFORM_ADMIN' && key.startsWith('studio.')) return false
  return user.permissions.includes(key)
}

type PageRule = [pattern: RegExp, need: PermissionKey[] | 'super' | 'open']
/** Page → the view permissions that open it (any of them). First match wins; unknown pages are open. */
const PAGES: PageRule[] = [
  [/^\/admin\/(permissions|admins|payment-methods|marketing)(\/|$)/, 'super'],
  [/^\/admin\/account$/, 'open'],
  [/^\/admin$/, ['admin.dashboard.view']],
  [/^\/admin\/users/, ['admin.users.view']],
  [/^\/admin\/teachers\/new/, ['admin.teachers.create']],
  [/^\/admin\/courses/, ['admin.courses.view']],
  [/^\/admin\/subjects/, ['admin.subjects.view']],
  [/^\/admin\/deleted/, ['admin.deleted.view']],
  [/^\/admin\/enrollments/, ['admin.enrollments.view']],
  [/^\/admin\/orders/, ['admin.orders.view']],
  [/^\/admin\/payments/, ['admin.payments.view']],
  [/^\/admin\/refunds/, ['admin.refunds.view']],
  [/^\/admin\/coupons/, ['admin.coupons.view']],
  [/^\/admin\/revenue-shares/, ['admin.shares.view']],
  [/^\/admin\/payouts/, ['admin.payouts.view']],
  [/^\/admin\/ledger/, ['admin.ledger.view']],
  [/^\/admin\/analytics$/, ['admin.analytics.view']],
  [/^\/admin\/analytics\/acquisition/, ['admin.acquisition.view']],
  [/^\/admin\/analytics\/courses/, ['admin.coursePerf.view']],
  [/^\/admin\/analytics\/sales/, ['admin.sales.view']],
  [/^\/admin\/analytics\/engagement/, ['admin.engagement.view']],
  [/^\/admin\/site-pages\/homepage/, ['admin.homePage.view']],
  [/^\/admin\/site-pages\/home/, ['admin.carousel.view']],
  [/^\/admin\/site-pages\/.+/, ['admin.sitePages.view']],
  [/^\/admin\/site-pages$/, ['admin.sitePages.view', 'admin.carousel.view', 'admin.homePage.view']],
  [/^\/admin\/settings/, ['admin.settings.view']],
  [/^\/admin\/audit/, ['admin.audit.view']],
  [/^\/admin\/jobs/, ['admin.jobs.view']],
  [/^\/admin\/monitoring/, ['admin.monitoring.view', 'admin.contact.view', 'admin.reviews.view']],
  [/^\/studio\/courses\/new/, ['studio.courses.create']],
  [/^\/studio\/courses\/[^/]+\/(content|lessons)/, ['studio.content.view']],
  [/^\/studio\/courses\/[^/]+\/quizzes/, ['studio.quizzes.view']],
  [/^\/studio\/courses\/[^/]+\/students/, ['studio.students.view']],
  [/^\/studio\/courses\/[^/]+\/media/, ['studio.media.view']],
  [/^\/studio\/courses\/[^/]+\/deleted/, ['studio.deleted.view']],
  [/^\/studio\/courses\/[^/]+\/team/, ['studio.team.view']],
  [/^\/studio\/courses\/[^/]+\/pricing/, ['studio.pricing.view']],
  [/^\/studio\/courses\/[^/]+\/history/, ['studio.history.view']],
  [/^\/studio\/courses/, ['studio.courses.view']],
  [/^\/studio\/earnings/, ['studio.earnings.view']],
]

/** Whether the menu permissions open this page; menus use it to hide links, layouts to answer 404. */
export function canOpen(user: AuthUser | null, pathname: string): boolean {
  const rule = PAGES.find(([re]) => re.test(pathname))
  if (!rule || rule[1] === 'open') return true
  if (rule[1] === 'super') return !!user?.isSuperAdmin
  return rule[1].some((k) => can(user, k))
}
