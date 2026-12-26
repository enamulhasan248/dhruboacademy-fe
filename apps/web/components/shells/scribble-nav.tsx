'use client'

import { useEffect, useRef } from 'react'
import { Link } from '@/i18n/navigation'
import { pathOf, pxAt, strokeRound, unitAt, type Box, type Stroke } from './scribble'

const MOVE_MS = 1330 // to the next word
const FURTHER = 0.3 // more for each word beyond that, as a share
const DRAW_MS = 1015 // the first loop, and wiping the last one away
const LAG = 0.35 // how long the back end waits, so that the line stretches between two words
const LEAN = 6 // px toward the pointer
const SQUASH = 0.06 // while pressed

/** One end of the line: where it comes from and goes to (units), and its speed at the start (px/ms). */
const end = () => ({ from: 0, to: 0, t0: 0, ms: 0, v: 0 })
type End = ReturnType<typeof end>

function placeOf(s: Stroke, e: End, now: number) {
  const to = pxAt(s, e.to)
  if (now >= e.t0 + e.ms) return to
  const from = pxAt(s, e.from)
  if (now <= e.t0) return from
  const t = (now - e.t0) / e.ms
  const done = t * t * (3 - 2 * t)
  return from * (1 - done) + to * done + e.v * e.ms * t * (1 - t) ** 2
}

/** Draws the line in `path` round the words of `nav`. Returns how to say which page is open (-1: none of them). */
function run(nav: HTMLElement, path: SVGPathElement) {
  let stroke: Stroke | null = null
  let boxes: Box[] = []
  const [head, tail] = [end(), end()]
  // The word it is at or on its way to, -1 when wiped away; and the last one it was at.
  let [target, last, open, over] = [-1, 0, -1, -1]
  let [px, py, inside, pressed] = [0, 0, false, false]
  let [leanX, leanY, press] = [0, 0, 0]
  let [raf, prev] = [0, 0]

  /** Off to somewhere new from wherever it is now, keeping its speed, so that it never jerks. */
  const aim = (e: End, to: number, ms: number, wait = 0) => {
    const now = performance.now()
    const at = placeOf(stroke!, e, now)
    const v = (at - placeOf(stroke!, e, now - 8)) / 8
    const moving = Math.abs(v) > 0.001
    Object.assign(e, { from: unitAt(stroke!, at), to, ms, v, t0: now + (moving ? 0 : wait) })
  }
  const go = (k: number) => {
    if (!stroke || k === target) return
    const now = performance.now()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = still ? 0 : DRAW_MS
    if (k < 0) aim(tail, head.to, draw)
    else if (target < 0 && placeOf(stroke, head, now) - placeOf(stroke, tail, now) < 1) {
      Object.assign(tail, { from: 2 * k, to: 2 * k, ms: 0 })
      Object.assign(head, { from: 2 * k, to: 2 * k, ms: 0 })
      aim(head, 2 * k + 1, draw)
    } else {
      const ms = still ? 0 : MOVE_MS * (1 + FURTHER * Math.max(0, Math.abs(k - last) - 1))
      // The end in front leaves first.
      const on = 2 * k > unitAt(stroke, placeOf(stroke, tail, now))
      aim(head, 2 * k + 1, ms, on ? 0 : ms * LAG)
      aim(tail, 2 * k, ms, on ? ms * LAG : 0)
    }
    target = k
    if (k >= 0) last = k
    wake()
  }
  const settle = () => go(over >= 0 ? over : open)

  const wake = () => {
    if (raf) return
    prev = performance.now()
    raf = requestAnimationFrame(frame)
  }
  function frame() {
    raf = 0
    const b = boxes[last]
    if (!stroke || !b) return
    const now = performance.now()
    const dt = Math.min(0.05, (now - prev) / 1000)
    prev = now
    const [a, z] = [placeOf(stroke, tail, now), placeOf(stroke, head, now)]
    path.setAttribute('d', pathOf(stroke, Math.min(a, z), Math.max(a, z)))

    const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2]
    const near = (v: number, size: number) => Math.max(-1, Math.min(1, v / size))
    const x = inside ? near(px - cx, b.w + 32) * LEAN : 0
    const y = inside ? near(py - cy, 42) * LEAN * 0.6 : 0
    const k = 1 - Math.exp(-dt * 8)
    leanX += (x - leanX) * k
    leanY += (y - leanY) * k
    press += (+pressed - press) * (1 - Math.exp(-dt * 14))
    const [sx, sy] = [1 + (press * SQUASH) / 2, 1 - press * SQUASH]
    path.setAttribute(
      'transform',
      `translate(${cx + leanX} ${cy + leanY}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`,
    )
    const resting =
      now >= Math.max(head.t0 + head.ms, tail.t0 + tail.ms) &&
      Math.abs(x - leanX) + Math.abs(y - leanY) + Math.abs(+pressed - press) < 0.02
    if (!resting) raf = requestAnimationFrame(frame)
  }

  const off = new AbortController()
  const on = (target: EventTarget, type: string, fn: (e: PointerEvent) => void) =>
    target.addEventListener(type, (e) => fn(e as PointerEvent), { signal: off.signal })
  const wordOf = (e: Event) =>
    [...nav.querySelectorAll('a')].indexOf((e.target as Element).closest('a')!)
  const moves = !matchMedia('(prefers-reduced-motion: reduce)').matches
  on(nav, 'pointerover', (e) => {
    over = wordOf(e)
    settle()
  })
  on(nav, 'pointermove', (e) => {
    const r = nav.getBoundingClientRect()
    ;[px, py, inside] = [e.clientX - r.left, e.clientY - r.top, moves]
    wake()
  })
  on(nav, 'pointerleave', () => {
    ;[over, inside, pressed] = [-1, false, false]
    settle()
    wake()
  })
  on(nav, 'pointerdown', () => {
    pressed = moves
    wake()
  })
  for (const type of ['pointerup', 'pointercancel'])
    on(window, type, () => {
      pressed = false
      wake()
    })
  on(nav, 'focusin', (e) => {
    if (!(e.target as Element).matches(':focus-visible')) return
    over = wordOf(e)
    settle()
  })
  on(nav, 'focusout', () => {
    over = -1
    settle()
  })

  // Also when the font arrives, and when the menu appears on a wider screen.
  const ro = new ResizeObserver(() => {
    boxes = [...nav.querySelectorAll('span')].map((el) => ({
      x: el.offsetLeft,
      y: el.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
    }))
    stroke = nav.offsetWidth ? strokeRound(boxes, parseFloat(getComputedStyle(nav).fontSize)) : null
    settle()
    wake()
  })
  ro.observe(nav)
  return {
    setOpen(k: number) {
      open = k
      settle()
    },
    stop() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      off.abort()
    },
  }
}

/** The site's menu: a hand-drawn loop round the open page, which runs along one line to the word you point at. */
export function ScribbleNav({
  links,
  current,
  label,
}: {
  links: { href: string; label: string }[]
  /** The open page's place in `links`, -1 when it is none of them. */
  current: number
  label: string
}) {
  const nav = useRef<HTMLElement>(null)
  const path = useRef<SVGPathElement>(null)
  const line = useRef<ReturnType<typeof run>>(null)
  const n = links.length
  useEffect(() => {
    line.current = run(nav.current!, path.current!)
    return () => line.current?.stop()
  }, [n])
  useEffect(() => line.current?.setOpen(current), [current, n])
  return (
    <nav
      ref={nav}
      aria-label={label}
      className="relative isolate -ml-(--half) hidden w-fit items-center text-[16px] [--half:clamp(15px,1.5vw,24px)] lg:flex"
    >
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-1 size-full overflow-visible"
      >
        <path
          ref={path}
          className="fill-none stroke-accent"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {links.map((l, i) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={i === current ? 'page' : undefined}
          className="px-(--half) py-3 font-medium whitespace-nowrap text-body hover:text-ink aria-[current=page]:text-ink"
        >
          <span>{l.label}</span>
        </Link>
      ))}
    </nav>
  )
}
