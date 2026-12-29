import { render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { CourseDetail, CourseFaq } from '@/lib/api/types'
import messages from '@/messages/en.json'
import { CourseView } from './course-view'

jest.mock('./buy-box', () => ({
  BuyBox: () => null,
  MobileBuyBar: () => null,
  PreviewBanner: () => null,
}))
jest.mock('./curriculum', () => ({ Curriculum: () => null }))
jest.mock('./track-event', () => ({ TrackEvent: () => null }))
jest.mock('@/components/meta-pixel', () => ({ PixelEvent: () => null }))
jest.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
}))

const show = (over: Partial<CourseDetail>, faq: CourseFaq[] = []) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <CourseView
        course={
          {
            id: 'c1',
            slug: 'algebra',
            title: 'Algebra',
            status: 'PUBLISHED',
            language: 'en',
            price: '1000.00',
            studentCount: 7,
            offlineStudents: 0,
            hashtags: [],
            teachers: [],
            subject: null,
            includes: [],
            faq: [],
            ...over,
          } as unknown as CourseDetail
        }
        outline={[]}
        faq={faq}
      />
    </NextIntlClientProvider>,
  )

it('shows the course’s own questions first, then the home page’s, each question once', () => {
  const { container } = show({ faq: [{ q: 'Can I get a refund?', a: 'Own answer' }] }, [
    { q: 'can i get a REFUND?', a: 'Home answer' },
    { q: 'When?', a: 'At night' },
  ])
  expect([...container.querySelectorAll('details')].map((x) => x.textContent)).toEqual([
    'Can I get a refund?Own answer',
    'When?At night',
  ])
})

it('has no FAQ section without questions', () => {
  show({})
  expect(screen.queryByRole('heading', { name: 'FAQ' })).toBeNull()
})

it.each([
  [320, '320 students taught in offline batches'],
  [1, '1 student taught in offline batches'],
])('shows %i offline students apart from the online ones', (offlineStudents, text) => {
  show({ offlineStudents })
  expect(screen.getByText(text)).toBeVisible()
})

it('says nothing about offline batches when there are none', () => {
  show({})
  expect(screen.queryByText(/offline/)).toBeNull()
})
