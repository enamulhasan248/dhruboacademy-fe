import { request } from '@/lib/api/client'
import type { CourseStatus, IsoDate, SubjectRef } from '@/lib/api/types'
import { artFor, type Drawn } from '@/lib/subjects'

// Home hero carousel (W1-01, edited on W3-31). Stored as site page 'home' (same draft / publish / history
// API as About and Contact); the API checks the same rules (site-content.ts checkCarousel).

export const CAROUSEL = { maxShown: 6, minInterval: 3, maxInterval: 15, altMax: 120 } as const
export const CAROUSEL_PAGES = ['/courses', '/teachers', '/about', '/contact', '/register'] as const
export type CarouselPage = (typeof CAROUSEL_PAGES)[number]

export type SlideLink =
  | { kind: 'course'; courseId: string }
  | { kind: 'page'; page: CarouselPage }
  | { kind: 'url'; url: string }
export interface Slide {
  id: string
  type: 'course' | 'promo'
  courseId?: string
  on: boolean
  /** Own images; empty on a course slide = the course thumbnail. */
  img: Pair
  alt: string
  link: SlideLink
}
export interface CarouselContent {
  interval: number
  slides: Slide[]
}
export interface CourseRef {
  slug: string
  title: string
  status: CourseStatus
  thumbnailUrl: string | null
  /** For the line under the title; the site-pages API leaves these out, the course lists have them. */
  hashtags?: string[]
  students?: number
  subject?: SubjectRef | null
}
export type CourseRefs = Record<string, CourseRef>

/** One slide as visitors see it. */
export interface ShownSlide {
  id: string
  img: string
  /** Shown on the card: the course's title, or a promo's description. */
  title: string
  alt: string
  href: string
  external: boolean
  /** Course slides without a picture: `img` is then the built-in art for it. */
  drawn?: Drawn
  /** Course slides only. */
  tag?: string
  students?: number
}

export const EMPTY_CAROUSEL: CarouselContent = { interval: 6, slides: [] }
export const HTTPS = /^https:\/\/[^\s<>"]+\.[^\s<>"]+$/

/** A light and a dark picture, from when the site had both modes. */
export type Pair = { light: string; dark: string }
const builtIn = (url: string) => url.startsWith('/art/')

/** The one picture a pair shows: an uploaded one before the built-in art, the dark one before the light one. */
export const pictureOf = ({ light, dark }: Pair) =>
  [dark, light].find((x) => x && !builtIn(x)) || dark || light

/** Makes `url` the picture the pair shows; an upload leaves a saved light picture as it is. */
export const setPicture = (p: Pair, url: string): Pair => ({
  light: url && !builtIn(url) ? p.light || url : url,
  dark: url,
})

const published = (courses: CourseRefs, id?: string) =>
  id && courses[id]?.status === 'PUBLISHED' ? courses[id] : null

/**
 * What the carousel shows: slides switched on whose course (if any) is published and whose link still
 * works. A course slide without its own image uses the course thumbnail, else the subject art.
 */
export function shownSlides(c: CarouselContent, courses: CourseRefs): ShownSlide[] {
  return c.slides.flatMap((s) => {
    if (!s.on) return []
    const course = s.type === 'course' ? published(courses, s.courseId) : null
    if (s.type === 'course' && !course) return []
    const subject = course?.subject ?? null
    const picture = pictureOf(s.img) || course?.thumbnailUrl
    const img = picture || (course && artFor(subject).dark)
    if (!img) return []
    const l = s.link
    let href: string
    if (l.kind === 'course') {
      const target = published(courses, l.courseId)
      if (!target) return []
      href = `/courses/${target.slug}`
    } else href = l.kind === 'page' ? l.page : l.url
    return [
      {
        id: s.id,
        img,
        title: course?.title ?? s.alt,
        alt: s.alt || course?.title || '',
        href,
        external: l.kind === 'url',
        drawn: picture ? undefined : { id: s.courseId!, subject },
        tag: course?.hashtags?.[0],
        students: course?.students,
      },
    ]
  })
}

/** Problems that block publishing (the API checks the same); empty = fine. */
export function carouselProblems(c: CarouselContent, courses: CourseRefs) {
  const p: { slide?: number; code: 'tooFew' | 'tooMany' | 'course' | 'image' | 'alt' | 'url' }[] =
    []
  const shown = c.slides.filter((s) => s.on).length
  if (shown < 1) p.push({ code: 'tooFew' })
  if (shown > CAROUSEL.maxShown) p.push({ code: 'tooMany' })
  c.slides.forEach((s, i) => {
    if (!s.on) return
    if (s.type === 'course' && !(s.courseId && courses[s.courseId]))
      p.push({ slide: i, code: 'course' })
    if (s.type === 'promo' && !pictureOf(s.img)) p.push({ slide: i, code: 'image' })
    if (s.type === 'promo' && !s.alt.trim()) p.push({ slide: i, code: 'alt' })
    if (s.link.kind === 'url' && !HTTPS.test(s.link.url)) p.push({ slide: i, code: 'url' })
    if (s.link.kind === 'course' && !courses[s.link.courseId]) p.push({ slide: i, code: 'course' })
  })
  return p
}

// ---- API ----
export interface CarouselLive {
  version: number
  content: CarouselContent
  publishedAt: IsoDate
  courses: CourseRefs
}
export interface CarouselAdmin {
  version: number
  publishedAt: IsoDate | null
  publishedBy: { fullName: string } | null
  content: CarouselContent | null
  history: {
    version: number
    note: string | null
    publishedAt: IsoDate
    publishedBy: { fullName: string }
    content: CarouselContent
  }[]
}
export const getCarousel = () => request<CarouselLive>('/site-pages/home')
export const adminCarousel = () => request<CarouselAdmin>('/admin/site-pages/home')
/** 409 when `baseVersion` is no longer live (another admin published first). */
export const publishCarousel = (body: {
  content: CarouselContent
  note?: string
  baseVersion: number
}) => request<CarouselAdmin>('/admin/site-pages/home/publish', { method: 'POST', body })
