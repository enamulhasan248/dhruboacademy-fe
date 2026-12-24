'use client'

import type { ReactNode } from 'react'
import { PALETTE } from '@/components/ui/display'

// Prototype `line` / `bars` / `funnel` drawn with SVG and CSS (D-045). Fed only by API data; empty input
// renders a short note instead of a broken chart.

export function LineChart({
  points,
  label,
  empty,
  height = 180,
  format = String,
}: {
  points: { x: string; y: number }[]
  label: string
  empty: ReactNode
  height?: number
  format?: (v: number) => string
}) {
  if (!points.length) return <p className="rule bg-white p-4 text-sm text-muted">{empty}</p>
  const w = 600
  const max = Math.max(...points.map((p) => p.y), 1) * 1.1
  const xy = points.map((p, i) => [
    points.length === 1 ? w / 2 : (i * w) / (points.length - 1),
    height - (p.y / max) * (height - 10) - 4,
  ])
  const d = `M${xy.map((p) => p.join(',')).join('L')}`
  const total = points.reduce((s, p) => s + p.y, 0)
  return (
    <figure className="rule bg-white p-3">
      <svg
        viewBox={`0 0 ${w} ${height}`}
        width="100%"
        height={height}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label}: ${format(total)}`}
      >
        {[0, 1, 2, 3].map((i) => (
          <line
            key={i}
            x1={0}
            x2={w}
            y1={(i * height) / 4 + 2}
            y2={(i * height) / 4 + 2}
            stroke="var(--color-field)"
            strokeWidth={1}
          />
        ))}
        <path
          d={`${d}L${xy.at(-1)![0]},${height}L${xy[0][0]},${height}Z`}
          fill="var(--color-cta)"
          opacity={0.22}
        />
        <path
          d={d}
          fill="none"
          stroke="var(--color-cta)"
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption className="flex justify-between text-[11px] text-muted">
        <span>{points[0].x}</span>
        {points.length > 1 && <span>{points.at(-1)!.x}</span>}
      </figcaption>
      <table className="sr-only">
        <tbody>
          {points.map((p) => (
            <tr key={p.x}>
              <th>{p.x}</th>
              <td>{format(p.y)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** Horizontal bars with a value on the right; `max` defaults to the largest value. */
export function Bars({
  items,
  empty,
  max,
}: {
  items: { label: ReactNode; value: number; display?: ReactNode }[]
  empty: ReactNode
  max?: number
}) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>
  const top = max ?? Math.max(...items.map((i) => i.value), 1)
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((it, i) => (
        <li key={i} className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3">
          <span className="truncate text-[12px] font-semibold">{it.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-chip">
            <span
              className={`block h-full rounded-full ${PALETTE[i % PALETTE.length]}`}
              style={{ width: `${Math.min(100, (100 * it.value) / top)}%` }}
            />
          </span>
          <span className="text-right text-xs font-bold">{it.display ?? it.value}</span>
        </li>
      ))}
    </ul>
  )
}
