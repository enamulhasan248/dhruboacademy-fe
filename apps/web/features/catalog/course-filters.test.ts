import type { CourseSummary } from '@/lib/api/types'
import { filterCourses, optionsFor, parseFilters, withFilters } from './course-filters'

const none = { chapters: 0, lessons: 0, videos: 0, pdfs: 0, images: 0, files: 0, quizzes: 0 }
const course = (
  id: string,
  title: string,
  price: string,
  mentor: string,
  hashtags: string[],
  counts = {},
  studentCount = 0,
) =>
  ({
    id,
    title,
    subtitle: null,
    price,
    studentCount,
    hashtags,
    counts: { ...none, ...counts },
    teachers: [{ id: mentor.toLowerCase(), fullName: mentor }],
  }) as unknown as CourseSummary

// In API order: newest first.
const all = [
  course(
    'p1',
    'HSC Physics 1st Paper',
    '1500.00',
    'Nusrat',
    ['hsc27', 'waves'],
    { videos: 3, quizzes: 1 },
    5,
  ),
  course('p2', 'HSC Physics 2nd Paper', '0.00', 'Rafiq', ['hsc27'], { videos: 1 }, 9),
  course('c1', 'HSC Chemistry', '900.00', 'Nusrat', ['organic'], { pdfs: 2 }, 5),
  course('e1', 'Spoken English', '0.00', 'Tania', []),
]
const f = (query = '') => parseFilters(new URLSearchParams(query))

test.each([
  ['', ['p1', 'p2', 'c1', 'e1']],
  ['subject=physics,chemistry', ['p1', 'p2', 'c1']],
  ['subject=physics,chemistry&price=free', ['p2']],
  ['subject=other', ['e1']],
  ['price=paid', ['p1', 'c1']],
  ['teacher=nusrat,tania', ['p1', 'c1', 'e1']],
  ['has=videos,quizzes', ['p1']],
  ['tag=waves,organic', ['p1', 'c1']],
  ['tag=%23WAVES', ['p1']],
  ['q=nusrat', ['p1', 'c1']],
  ['q=nusrat+physics', ['p1']],
  ['q=%23hsc', ['p1', 'p2']],
  ['q=%23aves', []],
  ['sort=price_asc', ['p2', 'e1', 'c1', 'p1']],
  ['sort=price_desc', ['p1', 'c1', 'p2', 'e1']],
  ['sort=students', ['p2', 'p1', 'c1', 'e1']],
  ['teacher=gone', []],
])('?%s', (query, want) => expect(filterCourses(all, f(query)).map((c) => c.id)).toEqual(want))

test('unknown values are ignored', () =>
  expect(f('subject=art,physics&price=cheap&has=x&sort=y')).toEqual({
    ...f(),
    subject: ['physics'],
  }))

test('Bangla matches however its letters are encoded', () => {
  const list = [course('b', 'এইচএসসি রসা\u09df\u09a8', '0', 'Tania', [])]
  expect(filterCourses(list, { ...f(), q: 'রসা\u09af\u09bc\u09a8' })).toHaveLength(1)
})

test('counts use the other groups; “includes” also uses its own ticks', () => {
  const o = optionsFor(all, f('subject=physics&price=free&has=videos'))
  expect(o.subject).toEqual([
    { value: 'physics', count: 1 },
    { value: 'chemistry', count: 0 },
    { value: 'other', count: 0 },
  ])
  expect(o.price).toEqual([
    { value: null, count: 2 },
    { value: 'free', count: 1 },
    { value: 'paid', count: 1 },
  ])
  expect(o.has).toEqual([
    { value: 'videos', count: 1 },
    { value: 'pdfs', count: 0 },
    { value: 'quizzes', count: 0 },
  ])
})

test('mentors and topics: most courses first, then by name, whatever is ticked', () => {
  const o = optionsFor(all, f('subject=other'))
  expect(o.teacher.map((x) => x.name)).toEqual(['Nusrat', 'Rafiq', 'Tania'])
  expect(o.tag.map((x) => x.value)).toEqual(['hsc27', 'organic', 'waves'])
})

test('the address keeps other parameters and drops the page', () => {
  const sp = new URLSearchParams('utm_source=fb&page=2&q=x')
  const next = new URLSearchParams(withFilters(sp, { q: '', subject: ['physics', 'math'] }))
  expect(Object.fromEntries(next)).toEqual({ utm_source: 'fb', subject: 'physics,math' })
  expect(withFilters(new URLSearchParams('sort=students'), { sort: 'newest' })).toBe('')
  expect(withFilters(new URLSearchParams(), { q: 'newest' })).toBe('?q=newest')
})
