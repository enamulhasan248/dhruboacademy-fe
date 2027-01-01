import type { AuthUser } from '@/lib/api/types'
import {
  afterLoginPath,
  can,
  canAccess,
  canOpen,
  canPreview,
  courseRole,
  homePath,
  profilePath,
} from './permissions'

const base: AuthUser = {
  id: 'u',
  email: 'x@y.z',
  fullName: 'X',
  role: 'STUDENT',
  status: 'ACTIVE',
  preferredLocale: 'en',
  emailVerifiedAt: null,
  mustChangePassword: false,
  tempPasswordExpiresAt: null,
  avatarUrl: null,
  bio: null,
  headline: null,
  courseRoles: [],
  isSuperAdmin: false,
  permissions: [],
}
const student = base
const teacher: AuthUser = {
  ...base,
  role: 'TEACHER',
  courseRoles: [
    { courseId: 'c1', role: 'TEACHER' },
    { courseId: 'c2', role: 'COURSE_ADMIN' },
  ],
}
const admin: AuthUser = { ...base, role: 'PLATFORM_ADMIN', permissions: ['admin.dashboard.view'] }

it('opens the studio to teachers and the Super Admin, and the admin area to admins only', () => {
  expect([null, student, teacher, admin].map((u) => canAccess(u, 'studio'))).toEqual([
    false,
    false,
    true,
    false,
  ])
  expect([null, student, teacher, admin].map((u) => canAccess(u, 'admin'))).toEqual([
    false,
    false,
    false,
    true,
  ])
  expect(canAccess(null, 'account')).toBe(false)
})

it('resolves course roles', () => {
  expect(courseRole(teacher, 'c1')).toBe('TEACHER')
  expect(courseRole(teacher, 'c2')).toBe('COURSE_ADMIN')
  expect(courseRole(teacher, 'c3')).toBeNull()
})

it('sends each role home and forces the first-login password change', () => {
  expect([student, teacher, admin].map(homePath)).toEqual(['/account', '/studio', '/admin'])
  expect(homePath({ ...admin, permissions: [] })).toBe('/admin/account')
  expect(homePath({ ...teacher, mustChangePassword: true })).toBe('/first-login')
  expect(afterLoginPath({ ...teacher, mustChangePassword: true }, '/checkout/x')).toBe(
    '/first-login',
  )
})

it('returns to the original page only when safe and allowed', () => {
  expect(afterLoginPath(student, '/checkout/python')).toBe('/checkout/python')
  expect(afterLoginPath(student, '/admin/users')).toBe('/account')
  expect(afterLoginPath(student, '/studio')).toBe('/account')
  expect(afterLoginPath(admin, '/studio/courses')).toBe('/admin')
  expect(afterLoginPath(teacher, '/studio/courses')).toBe('/studio/courses')
  // On the staff site these would leave for the student site (D-066).
  expect(afterLoginPath(teacher, '/checkout/python')).toBe('/studio')
  for (const evil of ['//evil.com', 'https://evil.com', '/\\evil.com', '']) {
    expect(afterLoginPath(student, evil)).toBe('/account')
  }
})

it('staff look at courses but are never students (D-055)', () => {
  const all = [null, student, teacher, admin]
  expect(all.map((u) => canAccess(u, 'student'))).toEqual([false, true, false, false])
  expect(all.map((u) => canPreview(u, 'c1'))).toEqual([false, false, true, true])
  expect(canPreview(teacher, 'c3')).toBe(false)
  expect([student, teacher, admin].map(profilePath)).toEqual([
    '/account/profile',
    '/studio/account',
    '/admin/account',
  ])
})

it('menu permissions open pages; Admins have no studio permissions, the Super Admin has all', () => {
  const t: AuthUser = { ...teacher, permissions: ['studio.courses.view', 'studio.content.view'] }
  expect(canOpen(t, '/studio/courses/c1/content')).toBe(true)
  expect(canOpen(t, '/studio/courses/c1/media')).toBe(false)
  expect(canOpen(t, '/studio/earnings')).toBe(false)
  expect(canOpen(t, '/studio/account')).toBe(true)
  const a: AuthUser = { ...admin, permissions: ['admin.courses.view', 'admin.carousel.view'] }
  expect(canOpen(a, '/admin/site-pages')).toBe(true)
  expect(canOpen(a, '/admin/site-pages/about')).toBe(false)
  expect(canOpen(a, '/admin/permissions')).toBe(false)
  expect(canOpen({ ...a, permissions: ['admin.payments.view'] }, '/admin/payment-methods')).toBe(
    false,
  )
  expect(can(a, 'studio.content.view')).toBe(false)
  expect(canOpen(a, '/admin/courses/c1')).toBe(true)
  expect(canOpen(a, '/admin/subjects')).toBe(false)
  expect(canOpen({ ...a, permissions: ['admin.subjects.view'] }, '/admin/subjects')).toBe(true)
  const sup: AuthUser = { ...admin, isSuperAdmin: true }
  expect(canOpen(sup, '/admin/permissions/templates')).toBe(true)
  expect(canOpen(sup, '/admin/payment-methods')).toBe(true)
  expect(canOpen(a, '/admin/marketing')).toBe(false)
  expect(canOpen(sup, '/admin/marketing')).toBe(true)
  expect(can(sup, 'admin.settings.update')).toBe(true)
  expect(canAccess(sup, 'studio')).toBe(true)
  expect(canOpen(sup, '/studio/courses/c1/content')).toBe(true)
  expect(can(sup, 'studio.content.update')).toBe(true)
})
