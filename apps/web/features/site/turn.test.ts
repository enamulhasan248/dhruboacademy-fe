import { placeOf } from './turn'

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

it('moves a mentor card from one end of the fan to the other only where it cannot be seen', () => {
  // Six cards, the fewest there are: the jump is at three places out, and cards fade out by then.
  expect(placeOf(3, 0.01, 6)).toBeCloseTo(2.99)
  expect(placeOf(3, -0.01, 6)).toBeCloseTo(-2.99)
})
