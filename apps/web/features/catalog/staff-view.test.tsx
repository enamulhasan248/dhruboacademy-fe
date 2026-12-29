import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { AuthUser, CourseDetail, OutlineNode } from '@/lib/api/types'
import messages from '@/messages/en.json'
import { PublicHeader } from '@/components/shells/public-header'
import { RequireArea } from '@/components/auth/require-area'
import { BuyBox, MobileBuyBar } from './buy-box'

// D-055: staff look at courses; only students buy and learn.
let user: AuthUser | null = null
const replace = jest.fn()
jest.mock('@/lib/auth/session', () => ({
  useSession: () => ({ user, status: user ? 'authenticated' : 'anonymous' }),
}))
jest.mock('@/lib/api/endpoints/learning', () => ({ myCourses: jest.fn().mockResolvedValue([]) }))
jest.mock('@/components/shells/scribble-nav', () => ({
  ScribbleNav: ({ links }: { links: { href: string; label: string }[] }) =>
    links.map((l) => (
      <a key={l.href} href={l.href}>
        {l.label}
      </a>
    )),
}))
jest.mock('next/navigation', () => ({ notFound: jest.fn() }))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === 'string' ? href : JSON.stringify(href)}>{children}</a>
  ),
  useRouter: () => ({ replace }),
  usePathname: () => '/courses',
}))

const as = (role: AuthUser['role'], over: Partial<AuthUser> = {}) =>
  ({
    fullName: 'X',
    role,
    courseRoles: [],
    permissions: ['admin.dashboard.view'],
    ...over,
  }) as unknown as AuthUser
const course = {
  id: 'c1',
  slug: 'algebra',
  price: '1000.00',
  status: 'PUBLISHED',
  counts: { lessons: 1, pdfs: 0, quizzes: 0 },
  includes: [],
} as unknown as CourseDetail
const outline = [
  { id: 'n1', nodeType: 'LESSON', isFreePreview: true, children: [] },
] as unknown as OutlineNode[]

function show(u: AuthUser | null, ui: React.ReactNode) {
  user = u
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
    </NextIntlClientProvider>,
  )
}
const hrefs = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'))

it.each([
  [as('PLATFORM_ADMIN', { isSuperAdmin: true }), 'Admin Console', '/admin'],
  [as('PLATFORM_ADMIN'), 'Admin Console', '/admin'],
  [as('TEACHER'), 'My Studio', '/studio'],
  [as('STUDENT'), 'My Learning', '/account'],
])('the top bar links each role to its own area (%#)', (u, label, href) => {
  show(u, <PublicHeader />)
  expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href)
  for (const other of ['Admin Console', 'My Studio', 'My Learning'].filter((x) => x !== label))
    expect(screen.queryByRole('link', { name: other })).toBeNull()
})

it('staff never see a way to buy; what they can open depends on the course', () => {
  const box = (
    <>
      <BuyBox course={course} outline={outline} />
      <MobileBuyBar course={course} />
    </>
  )
  show(as('PLATFORM_ADMIN'), box)
  expect(hrefs()).toEqual(['/learn/algebra'])
  document.body.innerHTML = ''
  show(as('TEACHER', { courseRoles: [{ courseId: 'c1', role: 'TEACHER' }] }), box)
  expect(hrefs()).toEqual(['/learn/algebra', '/studio/courses/c1'])
  document.body.innerHTML = ''
  show(as('TEACHER'), box)
  expect(hrefs()).toEqual(['/courses/algebra/preview/n1'])
  document.body.innerHTML = ''
  show(as('STUDENT'), box)
  expect(hrefs()).toContain('/checkout/algebra')
})

it('student pages send staff to their own area', () => {
  show(
    as('TEACHER'),
    <RequireArea area="student" fallback="…">
      My orders
    </RequireArea>,
  )
  expect(screen.queryByText('My orders')).toBeNull()
  expect(replace).toHaveBeenCalledWith('/studio')
})
