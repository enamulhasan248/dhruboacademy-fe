// The hand-drawn line of the menu, after Scribble Loop Nav by Originkit (originkit.dev), with the settings picked there.
// One stroke runs through the whole menu: a loop round each word, and a nearly straight line on to the next. What shows
// is a stretch of it. Item i is the units 2i to 2i + 1 along it; the line after it, 2i + 1 to 2i + 2.

export interface Box {
  x: number
  y: number
  w: number
  h: number
}
type Point = [number, number]
export interface Stroke {
  points: Point[]
  /** How far along each point is, px. */
  along: number[]
  /** How far along each unit starts. */
  units: number[]
}

// All in em of the menu's text, or degrees.
const PAD = 1
const HEIGHT = 2.64
const LEAD = 1.3
const CURL = 0.75
const SAG = 0.15
const START = 240
const SWEEP = 310
const DETAIL = 140

const RAD = Math.PI / 180
const TAU = Math.PI * 2
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const unit = (x: number, y: number): Point => {
  const l = Math.hypot(x, y) || 1
  return [x / l, y / l]
}

/** The same hand each time: a small seeded generator. */
function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

/** A Bézier curve through 3 or 4 control points, without its first point. */
function curve(steps: number, ...control: Point[]): Point[] {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps
    let c = control
    while (c.length > 1)
      c = c
        .slice(1)
        .map(([x, y], k): Point => [c[k]![0] * (1 - t) + x * t, c[k]![1] * (1 - t) + y * t])
    return c[0]!
  })
}

/** One loop: it rises from beside the word, goes round it clockwise, and ends in a short flick to the right. */
function loop({ x, y, w, h }: Box, i: number, em: number) {
  const rnd = random(7 * 977 + i * 131 + 1)
  const [p1, p2] = [rnd() * TAU, rnd() * TAU]
  const tilt = (-2 + (rnd() - 0.5) * 4) * RAD
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)]
  const [rx, ry] = [w / 2 + em * PAD, (em * HEIGHT) / 2]
  /** Round the word, `t` from 0 to 1: an ellipse, a little uneven, opening as it goes. */
  const at = (t: number): Point => {
    const a = (START + SWEEP * t) * RAD
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const r = 1 + 0.035 * Math.sin(2 * a + p1) + 0.022 * Math.sin(3 * a + p2) + 0.04 * (t - 0.5)
    const dx = rx * r * c
    let dy = ry * r * s
    if (s < 0) dy *= 1 + 0.08 * s
    else if (c > 0) dy += ry * 0.156 * s * c * c
    return [x + w / 2 + dx * cos - dy * sin, y + h / 2 + dx * sin + dy * cos]
  }
  const towards = (t: number) => {
    const [a, b] = [at(t), at(t + 0.002)]
    return unit(b[0] - a[0], b[1] - a[1])
  }
  const [from, to] = [at(0), at(1)]
  const [d0, d1] = [towards(0), towards(1)]
  const [lead, curl] = [em * LEAD, em * CURL]
  const start: Point = [from[0] - 0.6 * lead, from[1] + 0.8 * lead]
  const c0: Point = [from[0] - d0[0] * lead * 0.45, from[1] - d0[1] * lead * 0.45]
  const c1: Point = [to[0] + d1[0] * curl * 0.45, to[1] + d1[1] * curl * 0.45]
  const end: Point = [to[0] + curl * 0.95, to[1] - curl * 0.45]
  return {
    points: [
      start,
      ...curve(12, start, c0, from),
      ...Array.from({ length: DETAIL }, (_, k) => at((k + 1) / DETAIL)),
      ...curve(10, to, c1, end),
    ],
    start,
    end,
    into: unit(c0[0] - start[0], c0[1] - start[1]),
    out: unit(end[0] - c1[0], end[1] - c1[1]),
  }
}

/** The whole stroke, for words standing at `boxes`. */
export function strokeRound(boxes: Box[], em: number): Stroke {
  const loops = boxes.map((b, i) => loop(b, i, em))
  const points: Point[] = []
  const starts: number[] = []
  loops.forEach((l, i) => {
    const before = loops[i - 1]
    if (before) {
      const [a, b] = [before.end, l.start]
      const far = Math.hypot(b[0] - a[0], b[1] - a[1])
      const sag = em * SAG
      starts.push(points.length - 1)
      points.push(
        ...curve(
          32,
          a,
          [a[0] + before.out[0] * far * 0.35, a[1] + before.out[1] * far * 0.35 + sag],
          [b[0] - l.into[0] * far * 0.1, b[1] - l.into[1] * far * 0.1 + sag],
          b,
        ),
      )
      // The loop starts where the line has just ended.
      points.pop()
    }
    starts.push(points.length)
    points.push(...l.points)
  })
  starts.push(points.length - 1)
  let far = 0
  const along = points.map(([x, y], i) => {
    const p = points[i - 1]
    return p ? (far += Math.hypot(x - p[0], y - p[1])) : 0
  })
  return { points, along, units: starts.map((i) => along[i]!) }
}

/** From units to px along the stroke, and back. */
export function pxAt({ units }: Stroke, u: number) {
  const k = clamp(Math.floor(u), 0, units.length - 2)
  return units[k]! + (clamp(u, 0, units.length - 1) - k) * (units[k + 1]! - units[k]!)
}
export function unitAt({ units }: Stroke, px: number) {
  const k = clamp(
    units.findLastIndex((v) => v <= px),
    0,
    units.length - 2,
  )
  return k + clamp((px - units[k]!) / (units[k + 1]! - units[k]! || 1), 0, 1)
}

/** The stretch between two places (px along) as SVG path data: curves through the middles of its pieces. */
export function pathOf({ points, along }: Stroke, from: number, to: number) {
  const at = (px: number): Point => {
    const i = clamp(
      along.findLastIndex((v) => v <= px),
      0,
      points.length - 2,
    )
    const [a, b] = [points[i]!, points[i + 1]!]
    const t = clamp((px - along[i]!) / (along[i + 1]! - along[i]! || 1), 0, 1)
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  }
  if (to - from < 0.5) return ''
  const text = (...v: number[]) => v.map((x) => x.toFixed(2)).join(' ')
  const end = at(to)
  const inside = points.filter((_, i) => along[i]! > from && along[i]! < to)
  const pieces = inside.map(([x, y], i) => {
    const [nx, ny] = inside[i + 1] ?? end
    return `Q${text(x, y, (x + nx) / 2, (y + ny) / 2)}`
  })
  return `M${text(...at(from))}${pieces.join('')}L${text(...end)}`
}
