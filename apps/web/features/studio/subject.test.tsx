import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import DetailsPage from '@/app/[locale]/studio/courses/[id]/details/page'
import { adminCourses } from '@/lib/api/endpoints/admin'
import { studioSubjects, updateCourse, type StudioCourse } from '@/lib/api/endpoints/studio'
import type { SubjectRef } from '@/lib/api/types'
import messages from '@/messages/en.json'
import { adminCarousel } from '@/features/site/carousel'
import { CarouselEditor } from '@/features/site/carousel-editor'
import { StudioCourseCard } from './studio-bits'

jest.mock('@/lib/api/endpoints/admin')
jest.mock('@/lib/api/endpoints/studio', () => ({
  studioSubjects: jest.fn(),
  updateCourse: jest.fn(),
  publicImage: (id: string | null) => id,
}))
jest.mock('@/lib/api/endpoints/catalog', () => ({ listHashtags: async () => [] }))
jest.mock('@/features/site/carousel', () => ({
  ...jest.requireActual('@/features/site/carousel'),
  adminCarousel: jest.fn(),
}))
jest.mock('@/features/site/hero-carousel', () => ({
  HeroCarousel: ({ slides }: { slides: { drawn?: { subject: unknown } }[] }) => (
    <pre data-testid="slides">{JSON.stringify(slides.map((s) => s.drawn?.subject))}</pre>
  ),
}))
jest.mock('@/features/site/site-editor', () => ({ ImageSlot: () => null }))
jest.mock('@/components/kit/rich-editor', () => ({ RichEditor: () => null }))
jest.mock('@/features/studio/use-workspace', () => ({ useWorkspace: () => ({ course }) }))
jest.mock('@/lib/auth/use-can', () => ({
  useCan: () => ({ can: (k: string) => k !== 'admin.subjects.view' }),
}))
jest.mock('@/components/auth/can', () => ({
  Can: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#x">{children}</a>,
}))

const subject = (id: string, name: string, colour: SubjectRef['colour']): SubjectRef => ({
  id,
  slug: id,
  name,
  colour,
  art: 'physics',
  sortOrder: 1,
})
const physics = subject('phy', 'Physics', 'cream')
const course = {
  id: 'c1',
  slug: 'waves',
  title: 'Waves',
  status: 'PUBLISHED',
  lockVersion: 3,
  subjectId: 'phy',
  thumbnailMediaId: null,
  hashtags: [],
  updatedAt: '2026-12-29T00:00:00Z',
} as unknown as StudioCourse

const show = (ui: ReactNode) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
    </NextIntlClientProvider>,
  )
const ground = (el: Element | null) => (el as HTMLElement).style.background

// jsdom has none
globalThis.structuredClone ??= (x: unknown) => JSON.parse(JSON.stringify(x))

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(studioSubjects).mockResolvedValue([physics, subject('chem', 'Chemistry', 'azure')])
})

it('course cards without a photo show the drawing of their subject, from one request', async () => {
  const { container } = show(
    <>
      <StudioCourseCard course={course} />
      <StudioCourseCard course={{ ...course, id: 'c2', subjectId: 'chem' }} />
    </>,
  )
  const [a, b] = container.querySelectorAll('.poster')
  await waitFor(() => expect(ground(a)).toBe('var(--color-cream)'))
  expect(ground(b)).toBe('var(--color-azure)')
  expect(studioSubjects).toHaveBeenCalledTimes(1)
})

it('a teacher picks the subject; the picture follows and the choice is sent', async () => {
  jest.mocked(updateCourse).mockResolvedValue(course)
  const user = userEvent.setup()
  const { container } = show(<DetailsPage />)
  await screen.findByRole('option', { name: 'Chemistry' })
  const select = screen.getByLabelText('Subject')
  expect(select).toHaveValue('phy')
  await user.selectOptions(select, 'Chemistry')
  expect(ground(container.querySelector('.poster'))).toBe('var(--color-azure)')
  await user.selectOptions(select, 'No subject')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(updateCourse).toHaveBeenCalled())
  expect(jest.mocked(updateCourse).mock.calls[0][1].subjectId).toBeNull()
})

it('the carousel preview draws a course slide without a picture as the home page does', async () => {
  jest.mocked(adminCourses).mockResolvedValue({ items: [course], total: 1 } as never)
  jest.mocked(adminCarousel).mockResolvedValue({
    version: 1,
    publishedAt: null,
    publishedBy: null,
    history: [],
    content: {
      interval: 6,
      slides: [
        {
          id: 's1',
          type: 'course',
          courseId: 'c1',
          on: true,
          img: { light: '', dark: '' },
          alt: '',
          link: { kind: 'course', courseId: 'c1' },
        },
      ],
    },
  })
  show(<CarouselEditor />)
  await waitFor(() =>
    expect(JSON.parse(screen.getByTestId('slides').textContent!)).toEqual([physics]),
  )
})
