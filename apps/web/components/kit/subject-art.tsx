import type { SubjectColour } from '@/lib/api/types'
import type { Drawn } from '@/lib/subjects'

// Course pictures for courses without a photo: one flat colour and one drawing per subject, made from the maths or
// shape the subject is known for. Drawn in code, so they stay sharp on a full-width slide.

/** Colours of real stars, hot to cool, so the pictures and the sky behind them belong together. */
export const COLOUR: Record<SubjectColour, string> = {
  amber: 'var(--color-amber)',
  coral: 'var(--color-coral)',
  azure: 'var(--color-azure)',
  leaf: 'var(--color-leaf)',
  cream: 'var(--color-cream)',
}
const COLOURS = Object.values(COLOUR)
/** A number that is always the same for one id. */
const seedOf = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)
/** Subject colour; without a subject one of the same colours by the id, always the same one. */
export const groundOf = ({ id, subject }: Drawn) =>
  subject ? COLOUR[subject.colour] : COLOURS[seedOf(id) % COLOURS.length]!

// One decimal: enough for the eye, and the server and every browser then print the same path.
const f = (n: number) => n.toFixed(1)
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const line = (n: number, at: (t: number) => [number, number]) =>
  'M' +
  range(n + 1)
    .map((i) =>
      at(i / n)
        .map(f)
        .join(' '),
    )
    .join('L')
const polar = (r: number, a: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)]
const TAU = Math.PI * 2

const RINGS = range(11).map((i) => 22 + i * 34)
const HEXES = range(7).map((i) => (i ? polar(173, (i * TAU) / 6) : ([0, 0] as [number, number])))
const hexagon = ([x, y]: [number, number]) =>
  range(6).map((i) => {
    const [dx, dy] = polar(100, (i * TAU) / 6 + TAU / 12)
    return [x + dx, y + dy] as [number, number]
  })
const LISSAJOUS = line(240, (t) => [330 * Math.sin(3 * t * TAU + 0.6), 330 * Math.sin(4 * t * TAU)])
const strand = (shift: number) =>
  line(60, (t) => [150 * Math.sin(t * TAU * 1.25 + shift), -440 + t * 880])
const RUNGS = range(17).map((i) => {
  const t = (i + 0.5) / 17
  const x = 150 * Math.sin(t * TAU * 1.25)
  return { y: -440 + t * 880, x }
})
const BITS = range(81).map((i) => {
  const [x, y] = [i % 9, Math.floor(i / 9)]
  // Each row counts one further in binary.
  return { x: (x - 4) * 84, y: (y - 4) * 84, on: ((37 * (y + 3)) >> x) & 1 }
})
/** Star trails, a different night for each id. */
const trails = (seed: number) =>
  range(9).map((i) => {
    const r = 60 + i * 38
    const from = i * (1.3 + (seed % 7) * 0.45)
    return { from: polar(r, from), to: polar(r, from + 1.2 + ((i * seed) % 5) * 0.42), r }
  })

/** The drawing alone, on a square centred at 0,0. `.art-a` and `.art-b` move on hover (globals.css). */
export function SubjectArt({ id, subject, className }: Drawn & { className?: string }) {
  const stroke = { fill: 'none', stroke: 'var(--night)', strokeWidth: 13 }
  const art = {
    // Two sources, one pattern: interference.
    physics: ['a', 'b'].map((k) => (
      <g key={k} className={`art-${k}`}>
        <g transform={`translate(${k === 'a' ? -95 : 95} 0)`} {...stroke}>
          {RINGS.map((r) => (
            <circle key={r} r={r} />
          ))}
        </g>
      </g>
    )),
    // Fused rings, as in graphite.
    chemistry: (
      <g className="art-spin" {...stroke}>
        {HEXES.map((h, i) => (
          <path
            key={i}
            d={`M${hexagon(h)
              .map((p) => p.map(f).join(' '))
              .join('L')}Z`}
          />
        ))}
        {HEXES.flatMap(hexagon).map(([x, y], i) => (
          <circle key={i} cx={f(x)} cy={f(y)} r="17" fill="var(--night)" stroke="none" />
        ))}
        <circle r="46" />
      </g>
    ),
    // A Lissajous curve, 3 : 4.
    math: <path className="art-spin" d={LISSAJOUS} {...stroke} strokeWidth={15} />,
    biology: (
      <g className="art-spin" {...stroke} strokeWidth={34} strokeLinecap="round">
        {RUNGS.map((r) => (
          <path key={r.y} d={`M${f(-r.x)} ${f(r.y)}H${f(r.x)}`} strokeWidth="11" />
        ))}
        <path d={strand(0)} />
        <path d={strand(Math.PI)} />
      </g>
    ),
    ict: (
      <g className="art-spin" fill="var(--night)">
        {BITS.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={b.on ? 33 : 8} />
        ))}
      </g>
    ),
    // No subject: the brand's own sky, turning round one fixed star.
    other: (
      <>
        <g className="art-spin" {...stroke} strokeWidth={15} strokeLinecap="round">
          {trails(seedOf(id)).map((t) => (
            <path
              key={t.r}
              d={`M${t.from.map(f).join(' ')}A${t.r} ${t.r} 0 0 1 ${t.to.map(f).join(' ')}`}
            />
          ))}
        </g>
        <circle r="24" fill="var(--night)" />
      </>
    ),
  }[subject?.art ?? 'other']
  return (
    <svg aria-hidden viewBox="-420 -420 840 840" className={`overflow-visible ${className ?? ''}`}>
      {art}
    </svg>
  )
}
