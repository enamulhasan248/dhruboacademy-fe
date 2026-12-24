import { offTop, placeOf, restAt } from './turn'

it('turns the orbit to a card by the shortest way round', () => {
  expect(restAt(1, 30, 0)).toBe(-30)
  // Eleven cards on is one card back.
  expect(restAt(11, 30, 0)).toBe(30)
  // Whole turns already made are kept, not unwound.
  expect(restAt(0, 30, 725)).toBe(720)
})

it('measures how far a card is from the middle', () => {
  expect(offTop(0)).toBe(0)
  expect(offTop(370)).toBe(10)
  expect(offTop(-30)).toBe(30)
  expect(offTop(180)).toBe(180)
})

it('keeps a slide on both sides of the middle one, all the way round', () => {
  const places = (pos: number) => [0, 1, 2].map((k) => placeOf(k, pos, 3))
  expect(places(0)).toEqual([0, 1, -1])
  expect(places(2)).toEqual([1, -1, 0])
  // Carrying on past the last slide, or back past the first.
  expect(places(3)).toEqual(places(0))
  expect(places(-1)).toEqual(places(2))
  expect(placeOf(0, 0.5, 3)).toBe(-0.5)
})

it('keeps a single slide in the middle', () => expect(placeOf(0, 0, 1)).toBe(0))
