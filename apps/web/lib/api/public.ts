import { cacheLife, cacheTag } from 'next/cache'
import {
  getCourse,
  getCourseOutline,
  getTeacher,
  listCourses,
  listTeachers,
} from './endpoints/catalog'
import { isApiError } from './errors'
import { listReviews } from './endpoints/community'
import {
  getFacts,
  getMarketing,
  getSitePage,
  type SiteContent,
  type SitePageId,
} from './endpoints/site'
import type { SiteFacts } from './types'
import { getCarousel, shownSlides } from '@/features/site/carousel'
import { getHomePage, withRequired } from '@/features/site/home-page'

// Server-side reads for public pages (Arch §5 ISR): cached, tagged `catalog` / `course:<id>`; the API calls
// POST /api/revalidate on publish, price change or outline edits. A changed subject sends only `site:subjects`, so
// every read of courses or teachers has that tag too. Anonymous only (no token on the server).
const LIFE = { stale: 60, revalidate: 300, expire: 3600 }

/**
 * Build machines (CI) have no API. During `next build` only, a network failure turns the read into a
 * seconds-long cache entry, which Next leaves out of the static shell: that part renders at request time.
 * At runtime the error is thrown as usual.
 */
export function buildFallback<T>(e: unknown, value: T): T {
  if (
    process.env.NEXT_PHASE !== 'phase-production-build' ||
    !isApiError(e) ||
    e.code !== 'NETWORK_ERROR'
  )
    throw e
  cacheLife('seconds')
  return value
}

export async function catalog() {
  'use cache'
  cacheLife(LIFE)
  cacheTag('catalog')
  cacheTag('site:subjects')
  // shortcut: launch has ≤ 5 courses (Brief W1-01), so one page of 100 is the whole catalog; paginate past that.
  return listCourses({ pageSize: 100 }).then(
    (p) => p.items,
    (e) => buildFallback(e, []),
  )
}

export async function teachers() {
  'use cache'
  cacheLife(LIFE)
  cacheTag('catalog')
  cacheTag('site:subjects')
  return listTeachers({ pageSize: 100 }).then(
    (p) => p.items,
    (e) => buildFallback(e, []),
  )
}

/** null = not public (unpublished, deleted or unknown): the page then tries again in the browser for owners. */
export async function course(slug: string) {
  'use cache'
  cacheLife(LIFE)
  cacheTag('catalog')
  cacheTag('site:subjects')
  try {
    const [c, outline] = await Promise.all([getCourse(slug), getCourseOutline(slug)])
    cacheTag(`course:${c.id}`)
    return { course: c, outline }
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null
    throw e
  }
}

export async function teacher(id: string) {
  'use cache'
  cacheLife(LIFE)
  cacheTag('catalog')
  cacheTag('site:subjects')
  try {
    const [t, courses] = await Promise.all([
      getTeacher(id),
      listCourses({ teacherId: id, pageSize: 100 }),
    ])
    return { teacher: t, courses: courses.items }
  } catch (e) {
    if (isApiError(e) && (e.status === 404 || e.status === 422)) return null
    throw e
  }
}

/**
 * Live About / Contact content; null until the API has a published version (the page then shows the
 * built-in text). Tagged `site:<page>`, which the API revalidates on publish.
 */
export async function sitePage<P extends SitePageId>(page: P): Promise<SiteContent<P> | null> {
  'use cache'
  cacheLife(LIFE)
  cacheTag(`site:${page}`)
  try {
    return (await getSitePage(page)).content
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null
    return buildFallback(e, null)
  }
}

/**
 * Home carousel slides as visitors see them; null until first publish (the home page then shows its
 * built-in hero). Tagged `site:home` (publish), `catalog` (a course was unpublished or changed) and `site:subjects`.
 */
export async function homeCarousel() {
  'use cache'
  cacheLife(LIFE)
  cacheTag('site:home')
  cacheTag('catalog')
  cacheTag('site:subjects')
  try {
    const [live, list] = await Promise.all([getCarousel(), catalog()])
    const courses = { ...live.courses }
    for (const { id, hashtags, studentCount, subject } of list)
      if (courses[id]) courses[id] = { ...courses[id], hashtags, students: studentCount, subject }
    const slides = shownSlides(live.content, courses)
    return slides.length ? { slides, interval: live.content.interval } : null
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null
    return buildFallback(e, null)
  }
}

/**
 * Pixel ID, verification codes and the site's own address (Admin → Meta & Google), tagged `site:marketing`.
 * Every page reads this, so a failure must never break one: it goes without for a minute.
 */
export async function marketing() {
  'use cache'
  cacheLife(LIFE)
  cacheTag('site:marketing')
  return getMarketing().catch(() => {
    cacheLife({ stale: 60, revalidate: 60, expire: 3600 })
    return { origin: null, pixelId: null, domainCode: '', googleCode: '' }
  })
}

/**
 * Refund period and payment methods, tagged `site:facts` (the API sends it when either setting changes). Every page
 * reads this too: on a failure it is null, no page promises anything, and it is tried again after a minute.
 */
export async function facts(): Promise<SiteFacts | null> {
  'use cache'
  cacheLife(LIFE)
  cacheTag('site:facts')
  return getFacts().catch(() => {
    cacheLife({ stale: 60, revalidate: 60, expire: 3600 })
    return null
  })
}

/** Home testimonials: the newest visible 4–5 star reviews with text. */
export async function homeReviews() {
  'use cache'
  cacheLife(LIFE)
  cacheTag('catalog')
  return listReviews({ minRating: 4, pageSize: 12 }).then(
    (p) => p.items.filter((r) => r.body?.trim()),
    (e) => buildFallback(e, []),
  )
}

/**
 * The published home page (W3-36: sections below the carousel, and the footer of every public page); null until
 * first publish (the built-in layout shows meanwhile). Tagged `site:homepage`, which the API revalidates on publish.
 */
export async function homePage() {
  'use cache'
  cacheLife(LIFE)
  cacheTag('site:homepage')
  try {
    const live = await getHomePage()
    return { content: withRequired(live.content), reviews: live.reviews }
  } catch (e) {
    if (isApiError(e) && e.status === 404) return null
    return buildFallback(e, null)
  }
}
