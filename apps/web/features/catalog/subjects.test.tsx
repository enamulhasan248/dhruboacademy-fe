import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import type { CourseSummary, SubjectRef, TeacherProfile } from '@/lib/api/types'
import messages from '@/messages/en.json'
import { PopularCourses } from './popular-courses'
import { TeacherGrid } from './teacher-grid'

jest.mock('@/features/site/sky', () => ({ useStill: () => true }))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
}))
beforeAll(() => {
  window.matchMedia ??= () =>
    ({ matches: false, addEventListener() {}, removeEventListener() {} }) as never
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

const subject = (slug: string, name: string, sortOrder: number): SubjectRef => ({
  id: slug,
  slug,
  name,
  colour: 'leaf',
  art: 'other',
  sortOrder,
})
const physics = subject('physics', 'Physics', 1)
const botany = subject('botany', 'Botany', 2)
const show = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  )
const words = () => screen.queryAllByRole('button').map((b) => b.textContent)
const titles = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)

test('mentors are listed under the subjects of their courses, not their headline', async () => {
  const mentor = (id: string, fullName: string, headline: string, subjects: SubjectRef[]) =>
    ({
      id,
      fullName,
      headline,
      subjects,
      avatarUrl: null,
      publishedCourseCount: 1,
    }) as TeacherProfile
  show(
    <TeacherGrid
      teachers={[
        mentor('a', 'Nusrat', 'Physics teacher', [botany]),
        mentor('b', 'Rafiq', '', [physics, botany]),
        mentor('c', 'Tania', 'Physics teacher', []),
      ]}
    />,
  )
  expect(words()).toEqual(['All', 'Physics', 'Botany'])
  await userEvent.click(screen.getByRole('button', { name: 'Physics' }))
  expect(titles()).toEqual(['Rafiq'])
  await userEvent.click(screen.getByRole('button', { name: 'Botany' }))
  expect(titles()).toEqual(['Nusrat', 'Rafiq'])
})

test('the home row offers the subjects of its own courses', async () => {
  const course = (id: string, title: string, s: SubjectRef | null) =>
    ({
      id,
      slug: id,
      title,
      subject: s,
      price: '0',
      thumbnailUrl: null,
      hashtags: [],
      teachers: [],
      counts: { lessons: 1, pdfs: 0, quizzes: 0 },
    }) as unknown as CourseSummary
  show(
    <PopularCourses
      label="Popular"
      courses={[course('1', 'HSC Physics', botany), course('2', 'Spoken English', null)]}
    />,
  )
  expect(screen.queryByRole('button', { name: 'Physics' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Botany' }))
  expect(titles()).toEqual(['HSC Physics'])
})

test('without subjects, or from an API that does not send them yet, there is no row of them', () => {
  const teachers = [
    { id: 'a', fullName: 'Nusrat', subjects: [] },
    { id: 'b', fullName: 'Rafiq' },
  ]
  show(<TeacherGrid teachers={teachers as unknown as TeacherProfile[]} />)
  expect(words()).toEqual([])
  expect(titles()).toEqual(['Nusrat', 'Rafiq'])
})
