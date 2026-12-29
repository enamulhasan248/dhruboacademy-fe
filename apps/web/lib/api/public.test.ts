/** @jest-environment node */
import { cacheLife, cacheTag } from 'next/cache'
import { getCarousel } from '@/features/site/carousel'
import {
  getCourse,
  getCourseOutline,
  getTeacher,
  listCourses,
  listTeachers,
} from './endpoints/catalog'
import { getFacts } from './endpoints/site'
import { catalog, course, facts, homeCarousel, teacher, teachers } from './public'

jest.mock('next/cache', () => ({ cacheTag: jest.fn(), cacheLife: jest.fn() }))
jest.mock('./endpoints/catalog')
jest.mock('./endpoints/site')
jest.mock('@/features/site/carousel', () => ({
  ...jest.requireActual('@/features/site/carousel'),
  getCarousel: jest.fn(),
}))

const subject = {
  id: 's1',
  slug: 'chemistry',
  name: 'Chemistry',
  colour: 'azure',
  art: 'chemistry',
  sortOrder: 2,
}
const page = (items: unknown[]) => ({ items, total: items.length, page: 1, pageSize: 100 }) as never

beforeEach(() => {
  jest.mocked(cacheTag).mockClear()
  jest
    .mocked(listCourses)
    .mockResolvedValue(page([{ id: 'c1', hashtags: ['hsc'], studentCount: 3, subject }]))
  jest.mocked(listTeachers).mockResolvedValue(page([]))
  jest.mocked(getCourse).mockResolvedValue({ id: 'c1' } as never)
  jest.mocked(getCourseOutline).mockResolvedValue([])
  jest.mocked(getTeacher).mockResolvedValue({ id: 't1' } as never)
  const slide = (id: string) => ({
    id: `slide-${id}`,
    type: 'course',
    courseId: id,
    on: true,
    img: { light: '', dark: '' },
    alt: '',
    link: { kind: 'course', courseId: id },
  })
  const ref = { slug: 'x', title: 'HSC Physics', status: 'PUBLISHED', thumbnailUrl: null }
  jest.mocked(getCarousel).mockResolvedValue({
    content: { interval: 6, slides: [slide('c1'), slide('c2')] },
    courses: { c1: ref, c2: ref },
  } as never)
})

// The API sends only this tag when an admin changes a subject.
test.each([
  ['catalog', catalog],
  ['teachers', teachers],
  ['course', () => course('x')],
  ['teacher', () => teacher('t1')],
  ['homeCarousel', homeCarousel],
])('%s is dropped when a subject changes', async (_, read) => {
  await read()
  const own = jest.mocked(cacheTag).mock.calls.flat()
  // homeCarousel reads catalog(), which has the tag too.
  expect(own.filter((x) => x === 'site:subjects')).toHaveLength(read === homeCarousel ? 2 : 1)
})

test('the home carousel takes the subject from the catalogue, none for a course it does not have', async () => {
  const shown = await homeCarousel()
  expect(shown!.slides.map((s) => s.drawn)).toEqual([
    { id: 'c1', subject },
    { id: 'c2', subject: null },
  ])
})

test('the site facts have their own tag; a failure gives null and is tried again after a minute', async () => {
  const live = { refundDays: 5, methods: ['bkash' as const] }
  jest.mocked(getFacts).mockResolvedValueOnce(live)
  await expect(facts()).resolves.toEqual(live)
  expect(cacheTag).toHaveBeenCalledWith('site:facts')
  jest.mocked(getFacts).mockRejectedValueOnce(new Error('down'))
  await expect(facts()).resolves.toBeNull()
  expect(jest.mocked(cacheLife).mock.lastCall).toEqual([
    expect.objectContaining({ revalidate: 60 }),
  ])
})
