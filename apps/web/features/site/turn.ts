// Angles and places for the things that go round on the home page.

export const mod = (a: number, n: number) => ((a % n) + n) % n
/** How many places slide `k` is from the middle: negative = left. Slides wrap round, so there is always a next one. */
export const placeOf = (k: number, pos: number, n: number) => mod(k - pos + n / 2, n) - n / 2

/** The rotation that brings card `index` to the middle, by the shortest way round from `from`. */
export function restAt(index: number, step: number, from: number) {
  const base = -index * step
  return base + Math.round((from - base) / 360) * 360
}
/** How far a card is from the middle, in degrees (0–180). */
export const offTop = (angle: number) => Math.abs(((((angle + 180) % 360) + 360) % 360) - 180)
