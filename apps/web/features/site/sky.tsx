'use client'

import 'lenis/dist/lenis.css'
import './sky.css'
import { ReactLenis } from 'lenis/react'
import { animate, motionValue } from 'motion/react'
import { Suspense, useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { usePathname } from '@/i18n/navigation'

// The site's one idea: Dhrubo (ধ্রুব) is the Pole Star. The logo in the header is that star and never moves;
// everything that turns on the page turns round it, and scrolling lengthens the star trails like a long exposure.

/** Degrees the visitor has turned the sky by: with the hero carousel, with the mentors, and by going to other pages. */
export const skyTurn = { hero: motionValue(0), mentors: motionValue(0), travel: motionValue(0) }

const QUERY = '(prefers-reduced-motion: reduce)'
const watch = (cb: () => void) => {
  const m = matchMedia(QUERY)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
/** Reduced motion, read so that server and first client render agree (Motion's own hook does not). */
export const useStill = () =>
  useSyncExternalStore(
    watch,
    () => matchMedia(QUERY).matches,
    () => false,
  )

/** Star colours, blue-white to orange, about as often as they turn up in a night photo. */
const COLOURS = ['#a9c8ff', '#dbe7ff', '#dbe7ff', '#fff3d9', '#ffcf7d', '#ff9f72']
const COUNT = 190
const TAU = Math.PI * 2
const RAD = TAU / 360

/** Same sky for everyone: a small seeded generator instead of Math.random. */
function stars() {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: COUNT }, (_, i) => ({
    r: 0.05 + (0.95 * (i + rnd())) / COUNT,
    phase: rnd() * TAU,
    len: 0.55 + rnd() * 0.9,
    width: 0.8 + rnd() ** 3 * 3,
    alpha: 0.35 + rnd() * 0.55,
    colour: COLOURS[Math.floor(rnd() * COLOURS.length)]!,
  }))
}

function Trails() {
  const ref = useRef<HTMLCanvasElement>(null)
  const still = useStill()
  useEffect(() => {
    const el = ref.current!
    const c = el.getContext('2d')!
    const sky = stars()
    const open = motionValue(still ? 1 : 0)
    let [w, h, frame, length] = [0, 0, 0, 1]
    // Where the trails end: it follows the turn a moment late, so a quick turn draws longer trails.
    let tail = NaN
    const ask = () => (frame ||= requestAnimationFrame(draw))
    function draw() {
      frame = 0
      const y = still ? 0 : scrollY
      const done = still ? 0.2 : Math.min(y / length, 1)
      const turn =
        (y * 0.035 + skyTurn.hero.get() + skyTurn.mentors.get() + skyTurn.travel.get()) * RAD
      tail = still || Number.isNaN(tail) ? turn : tail + (turn - tail) * 0.09
      const smear = Math.max(-1, Math.min(1, turn - tail))
      const exposure = open.get() * (24 + 330 * done ** 2) * RAD
      const pole = parseFloat(getComputedStyle(el).getPropertyValue('--pole'))
      const far = Math.hypot(w / 2, h - pole)
      c.clearRect(0, 0, w, h)
      c.lineCap = 'round'
      for (const s of sky) {
        const from = s.phase + turn - Math.max(0, smear)
        c.beginPath()
        c.arc(
          w / 2,
          pole,
          s.r * far,
          from,
          from + Math.min(exposure * s.len + Math.abs(smear), TAU) + 0.0001,
        )
        c.strokeStyle = s.colour
        c.globalAlpha = s.alpha
        c.lineWidth = s.width
        c.stroke()
      }
      if (Math.abs(smear) > 0.002) ask()
    }
    const size = () => {
      const dpr = Math.min(devicePixelRatio, 1.5)
      ;[w, h] = [el.clientWidth, el.clientHeight]
      el.width = w * dpr
      el.height = h * dpr
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      ask()
    }
    const ro = new ResizeObserver((entries) => {
      length = Math.max(1, document.documentElement.scrollHeight - innerHeight)
      if (entries.some((e) => e.target === el)) size()
    })
    ro.observe(el)
    ro.observe(document.body)
    const off = [open, ...Object.values(skyTurn)].map((v) => v.on('change', ask))
    addEventListener('scroll', ask, { passive: true })
    // The shutter opens: points of light grow into trails.
    const intro = still
      ? null
      : animate(open, 1, { duration: 2.4, ease: [0.23, 1, 0.32, 1], delay: 0.1 })
    return () => {
      intro?.stop()
      off.forEach((x) => x())
      removeEventListener('scroll', ask)
      ro.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [still])
  return <canvas ref={ref} aria-hidden className="trails" />
}

/** Each page further turns the sky a little further; the star stays. */
function Travel() {
  const pathname = usePathname()
  const last = useRef(pathname)
  useEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    if (matchMedia(QUERY).matches) return
    const go = animate(skyTurn.travel, skyTurn.travel.get() + 55, {
      duration: 1.5,
      ease: [0.23, 1, 0.32, 1],
    })
    return () => go.stop()
  }, [pathname])
  return null
}

/** What public pages stand in: the sky and smooth scrolling (Lenis turns itself off for reduced motion). */
export function Sky({ children }: { children: ReactNode }) {
  return (
    <ReactLenis root options={{ allowNestedScroll: true }}>
      <div className="sky">
        <Trails />
        <Suspense fallback={null}>
          <Travel />
        </Suspense>
        {children}
      </div>
    </ReactLenis>
  )
}
