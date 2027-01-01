import { outline } from './goo-pill'

const pill = outline({ x: 10, y: 20, w: 170, h: 52 })

it('finds the way back to any point on the outline', () => {
  for (let s = 1; s < 390; s += 7) {
    const p = pill.at(s)
    // 30 px straight out from it.
    const near = pill.nearest(p.x + p.nx * 30, p.y + p.ny * 30)
    expect(near.dist).toBeCloseTo(30)
    expect(pill.between(near.s, s)).toBeCloseTo(0)
  }
})

it('is negative inside, and goes the short way round', () => {
  expect(pill.nearest(95, 46).dist).toBeCloseTo(-26)
  expect(pill.between(395, 5)).toBeLessThan(20)
})
