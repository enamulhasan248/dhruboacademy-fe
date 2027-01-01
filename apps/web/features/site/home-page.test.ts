import type { CourseSummary } from '@/lib/api/types'
import {
  contrastOf,
  copyLine,
  coursesFor,
  DEFAULT_HOME,
  homeProblems,
  hrefOf,
  look,
  newSection,
  withRequired,
  type HomePageContent,
  type PopularSection,
} from './home-page'

const course = (id: string, o: Partial<CourseSummary> = {}) =>
  ({
    id,
    slug: id,
    title: id,
    status: 'PUBLISHED',
    hashtags: [],
    studentCount: 0,
    ...o,
  }) as CourseSummary
const catalog = [
  course('a', { studentCount: 5, hashtags: ['hsc'] }),
  course('b', { studentCount: 50 }),
  course('c', { status: 'DRAFT', studentCount: 99, hashtags: ['hsc'] }),
]
const popular = DEFAULT_HOME.sections[0] as PopularSection
const withSections = (...extra: HomePageContent['sections']) => ({
  ...DEFAULT_HOME,
  sections: [...DEFAULT_HOME.sections.slice(0, -1), ...extra, DEFAULT_HOME.sections.at(-1)!],
})

it('picks published courses: most students, by hand (in order) or by hashtag', () => {
  expect(coursesFor(popular, catalog).map((c) => c.id)).toEqual(['b', 'a'])
  expect(
    coursesFor({ ...popular, mode: 'manual', ids: ['c', 'a', 'b'] }, catalog).map((c) => c.id),
  ).toEqual(['a', 'b'])
  expect(coursesFor({ ...popular, mode: 'tag', tag: 'hsc' }, catalog).map((c) => c.id)).toEqual([
    'a',
  ])
})

it('links to a course only while it is published', () => {
  expect(hrefOf({ kind: 'course', courseId: 'a' }, catalog)).toBe('/courses/a')
  expect(hrefOf({ kind: 'course', courseId: 'c' }, catalog)).toBeNull()
  expect(hrefOf({ kind: 'page', page: '/about' }, catalog)).toBe('/about')
})

it('the built-in page publishes as is; new sections come ready to publish', () => {
  expect(homeProblems(DEFAULT_HOME, catalog)).toEqual([])
  const all = (
    ['features', 'text', 'imageText', 'courses', 'stats', 'cta', 'faq', 'cards'] as const
  ).map((t) => newSection(t, t))
  // A new course collection still needs its hashtag chosen.
  expect(homeProblems(withSections(...all), catalog)).toEqual([{ section: 8, code: 'tag' }])
})

it('blocks unreadable custom colours, missing required sections and a footer out of place', () => {
  const cta = {
    ...newSection('cta', 'x'),
    style: look({ bg: 'color', light: '#1e1b4b', dark: '#e2e8f0', tone: 'light' }),
  }
  expect(homeProblems(withSections(cta), catalog)).toEqual([{ section: 5, code: 'contrast' }])
  // The light colour is not shown any more, so it cannot stand in the way.
  cta.style = look({ bg: 'color', light: '#e2e8f0', dark: '#1e1b4b', tone: 'light' })
  expect(homeProblems(withSections(cta), catalog)).toEqual([])
  expect(contrastOf({ tone: 'auto', dark: '#1e1b4b' })).toBeGreaterThan(4.5)
  const noMentors = {
    ...DEFAULT_HOME,
    sections: DEFAULT_HOME.sections.filter((s) => s.type !== 'mentors'),
  }
  expect(homeProblems(noMentors, catalog)).toEqual([{ code: 'required' }])
  const footerFirst = {
    ...DEFAULT_HOME,
    sections: [DEFAULT_HOME.sections.at(-1)!, ...DEFAULT_HOME.sections.slice(0, -1)],
  }
  expect(homeProblems(footerFirst, catalog)).toEqual([{ section: 0, code: 'footerLast' }])
})

describe('a page saved before About us, the FAQ, the headline and the closing block were required', () => {
  const ids = (c: HomePageContent) => c.sections.map((s) => s.id)
  const old = (...sections: HomePageContent['sections']) =>
    ({ page: DEFAULT_HOME.page, sections }) as HomePageContent
  const [pop, why, mentors, reviews, faq, footer] = DEFAULT_HOME.sections

  it('gets the built-in ones, and then publishes as is', () => {
    const c = withRequired(old(pop, mentors, reviews, footer))
    expect(ids(c)).toEqual(['popular', 'why', 'mentors', 'reviews', 'faq', 'footer'])
    expect(c.hero).toEqual(DEFAULT_HOME.hero)
    expect(c.close).toEqual(DEFAULT_HOME.close)
    expect(homeProblems(c, catalog)).toEqual([])
  })

  it('keeps its own ones: the first shown of each type, switched on, where it stands', () => {
    const own = { ...newSection('faq', 'faq-2'), title: 'Ours' }
    const hidden = { ...newSection('faq', 'faq-1'), on: false }
    const c = withRequired(
      old(own, pop, mentors, reviews, hidden, { ...why, on: false } as typeof why, footer),
    )
    expect(ids(c)).toEqual(['faq', 'popular', 'mentors', 'reviews', 'faq-1', 'why', 'footer'])
    expect(c.sections[0]).toMatchObject({ title: 'Ours', on: true })
    expect(c.sections[5].on).toBe(true)
    expect(ids(withRequired(old(pop, why, mentors, reviews, hidden, footer)))).toContain('faq')
  })

  it('leaves a complete page alone', () => {
    expect(withRequired(DEFAULT_HOME)).toEqual(DEFAULT_HOME)
    expect(faq.id).toBe('faq')
  })
})

it('needs a headline and a closing heading', () => {
  const c = {
    ...DEFAULT_HOME,
    hero: { line1: ' ', line2: '', body: '' },
    close: { title: '', body: '' },
  }
  expect(homeProblems(c, catalog)).toEqual([{ code: 'headline' }, { code: 'closing' }])
})

it('leaves “All rights reserved” to the footer, which adds it with the credit', () => {
  expect(copyLine('© 2026 Dhrubo Academy. All rights reserved.')).toBe('© 2026 Dhrubo Academy.')
  expect(copyLine('© 2026 Dhrubo Academy.')).toBe('© 2026 Dhrubo Academy.')
})
