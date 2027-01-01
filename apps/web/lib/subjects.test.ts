import { groundOf } from '@/components/kit/subject-art'
import type { SubjectRef } from './api/types'
import { artFor, drawingOf, drawnAs, subjectsIn } from './subjects'

const subject = (slug: string, sortOrder: number, o: Partial<SubjectRef> = {}): SubjectRef => ({
  id: `id-${slug}`,
  slug,
  name: slug,
  colour: 'amber',
  art: 'other',
  sortOrder,
  ...o,
})
const physics = subject('physics', 1, { art: 'physics' })
const chemistry = subject('chemistry', 2, { colour: 'coral', art: 'chemistry' })

test('the colour is the subject’s, and does not follow the title', () => {
  const course = { id: 'c1', title: 'HSC Physics', subject: chemistry }
  expect(groundOf(course)).toBe('var(--color-coral)')
  const renamed = { ...course, title: 'HSC Biology' }
  expect(groundOf(renamed)).toBe('var(--color-coral)')
})

test('without a subject one id always has the same colour, whatever its title', () => {
  const course = { id: 'c1', title: 'HSC Physics', subject: null }
  expect(groundOf(course)).toMatch(/^var\(--color-/)
  const renamed = { ...course, title: 'Renamed' }
  expect(groundOf(renamed)).toBe(groundOf(course))
  const colours = Array.from({ length: 40 }, (_, i) => groundOf({ id: `c${i}`, subject: null }))
  expect(new Set(colours).size).toBe(5)
})

test('subjects are listed once each, in the admin’s order', () => {
  expect(subjectsIn([chemistry, null, physics, { ...chemistry }])).toEqual([physics, chemistry])
  expect(subjectsIn([null])).toEqual([])
})

test('each built-in picture stands for a drawing, and each drawing for a picture', () => {
  const drawings = [1, 2, 3, 4, 5, 6].map((n) => drawingOf(`/art/course-${n}-light.jpg`))
  expect(drawings).toEqual(['physics', 'math', 'chemistry', 'biology', 'ict', 'other'])
  for (const art of drawings) expect(drawingOf(artFor({ ...physics, art }).dark)).toBe(art)
  expect(artFor(chemistry).dark).toBe('/art/course-3-dark.jpg')
  expect(artFor(null).light).toBe('/art/course-6-light.jpg')
  expect(drawingOf('/art/earth.webp')).toBe('other')
  expect(groundOf(drawnAs('/art/course-3-light.jpg', 'x'))).toBe('var(--color-coral)')
  expect(drawnAs('/art/earth.webp', 'x')).toEqual({ id: 'x', subject: null })
})
