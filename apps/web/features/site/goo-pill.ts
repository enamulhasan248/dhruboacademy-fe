export interface Pill {
  x: number
  y: number
  w: number
  h: number
}

/** The outline of a pill, walked clockwise from the left end of its top edge. */
export function outline({ x, y, w, h }: Pill) {
  const r = h / 2
  const flat = Math.max(0, w - h)
  const round = Math.PI * r
  const length = 2 * flat + 2 * round || 1
  return {
    /** The point `s` px along, and which way is out there. */
    at(s: number) {
      s = ((s % length) + length) % length
      if (s < flat) return { x: x + r + s, y, nx: 0, ny: -1 }
      s -= flat
      if (s < round) {
        const a = -Math.PI / 2 + s / r
        const [nx, ny] = [Math.cos(a), Math.sin(a)]
        return { x: x + w - r + nx * r, y: y + r + ny * r, nx, ny }
      }
      s -= round
      if (s < flat) return { x: x + w - r - s, y: y + h, nx: 0, ny: 1 }
      const a = Math.PI / 2 + (s - flat) / r
      const [nx, ny] = [Math.cos(a), Math.sin(a)]
      return { x: x + r + nx * r, y: y + r + ny * r, nx, ny }
    },
    /** The place on the outline nearest to a point, and how far off it is (negative inside). */
    nearest(px: number, py: number) {
      const cy = y + r
      const cx = Math.max(x + r, Math.min(x + w - r, px))
      const dist = Math.hypot(px - cx, py - cy) - r
      const a = Math.atan2(py - cy, px - cx)
      if (px > x + w - r) return { s: flat + (a + Math.PI / 2) * r, dist }
      if (px < x + r)
        return { s: 2 * flat + round + ((a < 0 ? a + Math.PI * 2 : a) - Math.PI / 2) * r, dist }
      return { s: py < cy ? px - (x + r) : flat + round + (x + w - r - px), dist }
    },
    /** From `a` to `b` the short way round. */
    between(a: number, b: number) {
      const d = (b - a) % length
      return d > length / 2 ? d - length : d < -length / 2 ? d + length : d
    },
  }
}
