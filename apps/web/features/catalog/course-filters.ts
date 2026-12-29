import type { CourseSummary, SubjectColour } from '@/lib/api/types'
import { subjectsIn } from '@/lib/subjects'

// The rules behind the filters of the courses page (W1-02): address ↔ filters, matching, sorting and counting.

const PRICES = ['free', 'paid'] as const
const HAS = ['videos', 'pdfs', 'quizzes'] as const
export const SORTS = ['newest', 'price_asc', 'price_desc', 'students'] as const

/** A subject's slug, or `other`: courses without a subject. */
export type Subject = string
export type Price = (typeof PRICES)[number]
export type Has = (typeof HAS)[number]
export type Sort = (typeof SORTS)[number]

export interface Filters {
  q: string
  subject: Subject[]
  price: Price | null
  teacher: string[]
  has: Has[]
  tag: string[]
  sort: Sort
}

export interface Option<T> {
  value: T
  /** Courses this choice gives together with the other groups. */
  count: number
  /** Mentors and subjects only: the other groups are named by their value. */
  name?: string
  /** Subjects only. */
  colour?: SubjectColour
}
export interface Options {
  subject: Option<Subject>[]
  price: Option<Price | null>[]
  teacher: Option<string>[]
  has: Option<Has>[]
  tag: Option<string>[]
}

export const NO_FILTERS: Omit<Filters, 'sort'> = {
  q: '',
  subject: [],
  price: null,
  teacher: [],
  has: [],
  tag: [],
}

/** Bangla letters such as য় have two encodings; NFC makes them one. */
const fold = (s: string) => s.normalize('NFC').toLowerCase()
const oneOf = <T extends string>(known: readonly T[], v: string | null) =>
  known.find((k) => k === v) ?? null

export function parseFilters(sp: URLSearchParams): Filters {
  const list = (key: string) => [...new Set((sp.get(key) ?? '').split(',').filter(Boolean))]
  const known = <T extends string>(key: string, values: readonly T[]) =>
    list(key).flatMap((v) => oneOf(values, v) ?? [])
  return {
    q: sp.get('q')?.trim() ?? '',
    subject: list('subject'),
    price: oneOf(PRICES, sp.get('price')),
    teacher: list('teacher'),
    has: known('has', HAS),
    tag: list('tag').map((x) => fold(x.trim().replace(/^#/, ''))),
    sort: oneOf(SORTS, sp.get('sort')) ?? 'newest',
  }
}

/** The address query after a change: '' or '?…'. Other parameters (utm_…) stay; an old `page` goes. */
export function withFilters(sp: URLSearchParams, patch: Partial<Filters>): string {
  const next = new URLSearchParams(sp)
  next.delete('page')
  for (const [key, value] of Object.entries(patch)) {
    const text = String(value ?? '')
    if (text && !(key === 'sort' && text === 'newest')) next.set(key, text)
    else next.delete(key)
  }
  return next.size ? `?${next}` : ''
}

const subjectIn = (c: CourseSummary): Subject => c.subject?.slug ?? 'other'

/** Without the subjects no course has now: an old link then shows the courses, not an empty page. */
export function knownFilters(f: Filters, courses: CourseSummary[]): Filters {
  const known = new Set(courses.map(subjectIn))
  return { ...f, subject: f.subject.filter((s) => known.has(s)) }
}

function matches(c: CourseSummary, f: Filters): boolean {
  const tags = c.hashtags.map(fold)
  const text = fold(
    [c.title, c.subtitle, ...c.teachers.map((x) => x.fullName), ...c.hashtags].join(' '),
  )
  const any = <T>(ticked: T[], has: (v: T) => boolean) => !ticked.length || ticked.some(has)
  return (
    fold(f.q)
      .split(/\s+/)
      .every((w) =>
        w.startsWith('#') ? tags.some((x) => x.startsWith(w.slice(1))) : text.includes(w),
      ) &&
    any(f.subject, (s) => s === subjectIn(c)) &&
    (!f.price || (f.price === 'free') === !Number(c.price)) &&
    any(f.teacher, (id) => c.teachers.some((x) => x.id === id)) &&
    f.has.every((k) => c.counts[k] > 0) &&
    any(f.tag, (x) => tags.includes(x))
  )
}

const ORDER: Record<Sort, (a: CourseSummary, b: CourseSummary) => number> = {
  newest: () => 0, // the API's order
  price_asc: (a, b) => Number(a.price) - Number(b.price),
  price_desc: (a, b) => Number(b.price) - Number(a.price),
  students: (a, b) => b.studentCount - a.studentCount,
}

export const filterCourses = (courses: CourseSummary[], f: Filters) =>
  courses.filter((c) => matches(c, f)).sort(ORDER[f.sort])

/** The choices the catalogue offers, each with its count; their order does not depend on what is ticked. */
export function optionsFor(courses: CourseSummary[], f: Filters): Options {
  const count = (patch: Partial<Filters>) =>
    courses.filter((c) => matches(c, { ...f, ...patch })).length
  const mostUsed = (values: string[], name = (v: string) => v) => {
    const uses = new Map<string, number>()
    for (const v of values) uses.set(v, (uses.get(v) ?? 0) + 1)
    return [...uses]
      .sort((a, b) => b[1] - a[1] || name(a[0]).localeCompare(name(b[0])))
      .map(([v]) => v)
  }
  const names = new Map(courses.flatMap((c) => c.teachers.map((x) => [x.id, x.fullName])))
  const subjects: Omit<Option<Subject>, 'count'>[] = subjectsIn(courses.map((c) => c.subject)).map(
    ({ slug, name, colour }) => ({ value: slug, name, colour }),
  )
  if (courses.some((c) => !c.subject)) subjects.push({ value: 'other' })
  return {
    subject: subjects.map((s) => ({ ...s, count: count({ subject: [s.value] }) })),
    price: [null, ...PRICES].map((value) => ({ value, count: count({ price: value }) })),
    teacher: mostUsed(
      courses.flatMap((c) => c.teachers.map((x) => x.id)),
      (id) => names.get(id)!,
    ).map((value) => ({ value, name: names.get(value), count: count({ teacher: [value] }) })),
    has: HAS.filter((k) => courses.some((c) => c.counts[k] > 0)).map((value) => ({
      value,
      count: count({ has: [...f.has, value] }),
    })),
    tag: mostUsed(courses.flatMap((c) => c.hashtags.map(fold))).map((value) => ({
      value,
      count: count({ tag: [value] }),
    })),
  }
}
