import { pathOf, pxAt, strokeRound, unitAt } from './scribble'

const words = [
  { x: 20, y: 30, w: 58, h: 24 },
  { x: 120, y: 30, w: 63, h: 24 },
  { x: 230, y: 30, w: 43, h: 24 },
]
const stroke = strokeRound(words, 16)

it('goes round each word, in one unbroken line', () => {
  words.forEach((b, i) => {
    const [from, to] = [pxAt(stroke, 2 * i), pxAt(stroke, 2 * i + 1)]
    const round = stroke.points.filter((_, k) => stroke.along[k]! >= from && stroke.along[k]! <= to)
    const [xs, ys] = [round.map((p) => p[0]), round.map((p) => p[1])]
    expect(Math.min(...xs)).toBeLessThan(b.x)
    expect(Math.max(...xs)).toBeGreaterThan(b.x + b.w)
    expect(Math.min(...ys)).toBeLessThan(b.y)
    expect(Math.max(...ys)).toBeGreaterThan(b.y + b.h)
  })
  const steps = stroke.along.slice(1).map((v, i) => v - stroke.along[i]!)
  expect(Math.min(...steps)).toBeGreaterThan(0)
  expect(Math.max(...steps)).toBeLessThan(8)
})

it('counts two units a word, and converts both ways', () => {
  expect(stroke.units).toHaveLength(6)
  for (const u of [0, 0.4, 1, 2.5, 4.9, 5]) expect(unitAt(stroke, pxAt(stroke, u))).toBeCloseTo(u)
  expect(strokeRound(words.slice(0, 1), 16).units).toHaveLength(2)
})

it('draws nothing for an empty stretch', () => {
  expect(pathOf(stroke, 40, 40)).toBe('')
  expect(pathOf(stroke, 0, 40)).toMatch(/^M[\d.]+ [\d.]+Q.*L[\d.]+ [\d.]+$/)
})
