import type { SubjectRef } from '@/lib/api/types'
import {
  carouselProblems,
  pictureOf,
  setPicture,
  shownSlides,
  type CarouselContent,
  type CourseRefs,
} from './carousel'

const courses: CourseRefs = {
  a: {
    slug: 'physics-1',
    title: 'Physics 1st Paper',
    status: 'PUBLISHED',
    thumbnailUrl: 'https://api/x/public',
    hashtags: ['hsc26', 'physics'],
    students: 12,
  },
  b: { slug: 'chem', title: 'Chemistry', status: 'UNPUBLISHED', thumbnailUrl: null },
}
const course = (id: string, courseId: string, on = true) => ({
  id,
  type: 'course' as const,
  courseId,
  on,
  img: { light: '', dark: '' },
  alt: '',
  link: { kind: 'course' as const, courseId },
})
const promo = {
  id: 'p',
  type: 'promo' as const,
  on: true,
  img: { light: '/art/a.jpg', dark: '' },
  alt: 'Offer',
  link: { kind: 'url' as const, url: 'https://dhruboacademy.tech/offer' },
}

test('a pair shows one picture: an upload before built-in art, else the dark one, else the light one', () => {
  const up = 'https://api/a/public'
  expect(pictureOf({ light: up, dark: '/art/earth.webp' })).toBe(up)
  expect(pictureOf({ light: up, dark: 'https://api/b/public' })).toBe('https://api/b/public')
  expect(pictureOf({ light: '/art/l.jpg', dark: '/art/d.jpg' })).toBe('/art/d.jpg')
  expect(pictureOf({ light: '/art/l.jpg', dark: '' })).toBe('/art/l.jpg')
  // Whatever is set is what shows; the saved light picture stays until then.
  for (const p of [
    { light: '', dark: '' },
    { light: up, dark: '' },
    { light: up, dark: '/art/d.jpg' },
  ])
    for (const url of ['https://api/new/public', '/art/earth.webp', ''])
      expect(pictureOf(setPicture(p, url))).toBe(url)
  expect(setPicture({ light: up, dark: '' }, 'https://api/new/public').light).toBe(up)
  expect(setPicture({ light: '', dark: '' }, up).light).toBe(up)
})

test('shows on, published slides; falls back to the course thumbnail', () => {
  const c: CarouselContent = {
    interval: 6,
    slides: [
      { ...course('1', 'a'), alt: 'The teacher at a blackboard' },
      course('2', 'b'),
      course('3', 'a', false),
      promo,
    ],
  }
  expect(shownSlides(c, courses)).toEqual([
    {
      id: '1',
      img: 'https://api/x/public',
      title: 'Physics 1st Paper',
      alt: 'The teacher at a blackboard',
      href: '/courses/physics-1',
      external: false,
      tag: 'hsc26',
      students: 12,
    },
    {
      id: 'p',
      img: '/art/a.jpg',
      title: 'Offer',
      alt: 'Offer',
      href: 'https://dhruboacademy.tech/offer',
      external: true,
    },
  ])
})

test('without a picture a course slide is drawn as its subject; a picked built-in picture stays', () => {
  const chemistry = { colour: 'azure', art: 'chemistry' } as SubjectRef
  const drawn = (subject?: SubjectRef | null, dark = '') =>
    shownSlides(
      { interval: 6, slides: [{ ...course('1', 'a'), img: { light: '', dark } }] },
      { a: { ...courses.a!, title: 'Physics', thumbnailUrl: null, subject } },
    )[0]
  expect(drawn(chemistry)).toMatchObject({
    img: '/art/course-3-dark.jpg',
    drawn: { id: 'a', subject: chemistry },
  })
  // The site-pages API sends no subject.
  expect(drawn(undefined)).toMatchObject({
    img: '/art/course-6-dark.jpg',
    drawn: { id: 'a', subject: null },
  })
  const picked = drawn(chemistry, '/art/course-4-dark.jpg')
  expect(picked).toMatchObject({ img: '/art/course-4-dark.jpg' })
  expect(picked!.drawn).toBeUndefined()
})

test('publish problems match the API rules', () => {
  expect(carouselProblems({ interval: 6, slides: [course('1', 'a', false)] }, courses)).toEqual([
    { code: 'tooFew' },
  ])
  const bad = {
    ...promo,
    img: { light: '', dark: '' },
    alt: ' ',
    link: { kind: 'url' as const, url: 'http://x' },
  }
  expect(carouselProblems({ interval: 6, slides: [bad] }, courses).map((p) => p.code)).toEqual([
    'image',
    'alt',
    'url',
  ])
})
