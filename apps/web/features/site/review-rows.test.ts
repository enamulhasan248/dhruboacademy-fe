import { rowsOf } from './review-rows'

const list = (n: number) => Array.from({ length: n }, (_, i) => i)

test.each([
  [0, 0],
  [1, 1],
  [2, 1],
  [3, 1],
  [4, 2],
  [6, 3],
  [12, 3],
])('%i reviews stand in %i rows, each once', (n, count) => {
  const rows = rowsOf(list(n))
  expect(rows).toHaveLength(count)
  expect(rows.flatMap((r) => r.items.slice(0, r.once)).sort((a, b) => a - b)).toEqual(list(n))
})

test('a moving row is two equal halves, each wide enough for the screen', () => {
  for (const n of [2, 3, 5, 8, 12])
    for (const { items } of rowsOf(list(n))) {
      const half = items.length / 2
      expect(half).toBeGreaterThanOrEqual(10)
      expect(items.slice(0, half)).toEqual(items.slice(half))
    }
})
