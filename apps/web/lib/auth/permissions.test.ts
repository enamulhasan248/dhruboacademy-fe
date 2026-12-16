import type { AuthUser } from '@/lib/api/types'
import { afterLoginPath, canAccess, courseRole, homePath, switcherViews } from './permissions'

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
const admin: AuthUser = { ...base, role: 'PLATFORM_ADMIN' }

it('lets higher roles see lower areas and never the reverse', () => {
  expect([null, student, teacher, admin].map((u) => canAccess(u, 'studio'))).toEqual([
    false,
    false,
    true,
    true,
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
  expect(homePath({ ...teacher, mustChangePassword: true })).toBe('/first-login')
  expect(afterLoginPath({ ...teacher, mustChangePassword: true }, '/checkout/x')).toBe(
    '/first-login',
  )
})

it('returns to the original page only when safe and allowed', () => {
  expect(afterLoginPath(student, '/checkout/python')).toBe('/checkout/python')
  expect(afterLoginPath(student, '/admin/users')).toBe('/account')
  expect(afterLoginPath(student, '/studio')).toBe('/account')
  expect(afterLoginPath(admin, '/studio/courses')).toBe('/studio/courses')
  for (const evil of ['//evil.com', 'https://evil.com', '/\\evil.com', '']) {
    expect(afterLoginPath(student, evil)).toBe('/account')
  }
})

it('builds the view switcher per role', () => {
  expect(switcherViews(student)).toEqual([])
  expect(switcherViews(teacher)).toEqual(['studio', 'student'])
  expect(switcherViews(admin)).toEqual(['admin', 'studio', 'student'])
})
