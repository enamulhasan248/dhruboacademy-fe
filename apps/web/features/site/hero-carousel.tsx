'use client'

import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { Link } from '@/i18n/navigation'
import { groundOf, SubjectArt } from '@/components/kit/subject-art'
import type { ShownSlide } from './carousel'
import { skyTurn, useStill } from './sky'
import { mod, placeOf } from './turn'

/**
 * W1-01 hero carousel: image-only slides, each opens the link the admin set. Moves every `interval`
 * seconds; drag or swipe, dots, arrow keys. It pauses while pointed at or focused, has a pause button, and never
 * moves by itself for people who prefer reduced motion. `preview` (W3-31) makes slides inert.
 */
export function HeroCarousel({
  slides,
  interval,
  preview,
}: {
  slides: ShownSlide[]
  interval: number
  preview?: boolean
}) {
  const t = useTranslations('home.carousel')
  const n = slides.length
  const still = useStill()
  const pos = useMotionValue(0)
  const [at, setAt] = useState(0)
  const [hold, setHold] = useState(false)
  const [paused, setPaused] = useState(false)
  const view = useRef<HTMLDivElement>(null)
  const dragged = useRef(false)
  const cur = n ? mod(at, n) : 0

  const go = (to: number, velocity = 0) => {
    setAt(to)
    if (still) pos.set(to)
    else animate(pos, to, { type: 'spring', duration: 0.9, bounce: 0.1, velocity })
  }
  useMotionValueEvent(pos, 'change', (v) => {
    if (!preview) skyTurn.hero.set(v * 14)
  })

  useEffect(() => {
    if (hold || paused || still || n < 2) return
    const id = setTimeout(() => {
      setAt(at + 1)
      animate(pos, at + 1, { type: 'spring', duration: 1.1, bounce: 0.1 })
    }, interval * 1000)
    return () => clearTimeout(id)
  }, [at, hold, paused, still, n, interval, pos])

  if (!n) return null
  const width = () => view.current!.offsetWidth
  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('label')}
      className="hero-slides"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={(e) => setHold(e.target.matches(':focus-visible'))}
      onBlur={() => setHold(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(at + 1)
        if (e.key === 'ArrowLeft') go(at - 1)
      }}
    >
      <motion.div
        ref={view}
        className={`relative mx-auto aspect-video w-(--slide) touch-pan-y select-none ${n > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={() => (dragged.current = false)}
        onPanStart={() => {
          if (n < 2) return
          dragged.current = true
          setHold(true)
          pos.stop()
        }}
        onPan={(_, i) => n > 1 && pos.set(pos.get() - i.delta.x / width())}
        onPanEnd={(e, i) => {
          if (n < 2) return
          // A mouse is still over the slide; a finger has left it.
          if (e.pointerType !== 'mouse') setHold(false)
          const v = -i.velocity.x / width()
          const to = Math.round(pos.get() + v * 0.35)
          go(Math.max(at - 1, Math.min(at + 1, to)), v)
        }}
        onDragStartCapture={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (preview || dragged.current) e.preventDefault()
        }}
      >
        {slides.map((s, k) => (
          <Slide
            key={s.id}
            slide={s}
            k={k}
            n={n}
            pos={pos}
            shown={k === cur}
            label={t('slideOf', { n: k + 1, total: n, alt: s.alt })}
          />
        ))}
      </motion.div>
      {n > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1">
          <button
            type="button"
            aria-label={paused ? t('play') : t('pause')}
            onClick={() => setPaused(!paused)}
            className="flex size-8 items-center justify-center rounded-full text-body hover:text-ink motion-reduce:hidden"
          >
            <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
              <path d={paused ? 'M3 1l10 6-10 6z' : 'M2 1h3.5v12H2zM8.5 1H12v12H8.5z'} />
            </svg>
          </button>
          <div role="group" aria-label={t('choose')} className="flex">
            {slides.map((s, k) => (
              <button
                key={s.id}
                type="button"
                aria-label={t('slideOf', { n: k + 1, total: n, alt: s.alt })}
                aria-current={k === cur || undefined}
                onClick={() => go(at + placeOf(k, at, n))}
                className="flex size-8 items-center justify-center"
              >
                <span
                  className={`size-2.5 rounded-full transition-[background-color,scale] duration-200 ${k === cur ? 'scale-125 bg-brand' : 'bg-ink/35'}`}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function Slide({
  slide: s,
  k,
  n,
  pos,
  shown,
  label,
}: {
  slide: ShownSlide
  k: number
  n: number
  pos: MotionValue<number>
  shown: boolean
  label: string
}) {
  const place = useTransform(pos, (p) => placeOf(k, p, n))
  const x = useTransform(place, (o) => `${o * 103}%`)
  const opacity = useTransform(place, [-1, 0, 1], [0.45, 1, 0.45])
  // Beyond its neighbours a slide is off the screen, on its way round to the other side.
  const visibility = useTransform(place, (o) => (Math.abs(o) > 1.4 ? 'hidden' : 'visible'))
  // The drawing turns as its slide comes in, like everything else on the page.
  const rotate = useTransform(place, (o) => o * -50)
  // On the slide waiting at the right it sits at the near edge, so there is something to see.
  const drift = useTransform(place, (o) => `${Math.max(0, Math.min(o, 1)) * -78}%`)
  // Only the middle slide speaks; its neighbours show their drawing.
  const words = useTransform(place, [-0.6, -0.1, 0.1, 0.6], [0, 1, 1, 0])
  const props = {
    'aria-roledescription': 'slide',
    'aria-label': label,
    'aria-hidden': !shown || undefined,
    tabIndex: shown ? 0 : -1,
    draggable: false,
    className: 'slide @container',
  }
  const img = s.dark.startsWith('/art/') ? (
    <span className="poster size-full" style={{ background: groundOf(s.alt) }}>
      <motion.span
        className="absolute top-[-8%] right-[-20%] h-[116%]"
        style={{ x: drift, rotate }}
      >
        <SubjectArt title={s.alt} className="h-full" />
      </motion.span>
      <motion.b
        className="absolute bottom-[7%] left-[5%] max-w-[52%] text-[8.6cqw] leading-[.95] font-bold tracking-[-.035em]"
        style={{ opacity: words }}
      >
        {s.alt}
      </motion.b>
    </span>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded images via the API redirect (D-043)
    <img src={s.dark} alt={s.alt} draggable={false} className="size-full object-cover" />
  )
  return (
    <motion.div
      className="absolute inset-0 rounded-[20px] bg-(--night,transparent)"
      style={{ x, visibility }}
    >
      <motion.div className="size-full" style={{ opacity }}>
        {s.external ? (
          <a href={s.href} target="_blank" rel="noopener noreferrer" {...props}>
            {img}
          </a>
        ) : (
          <Link href={s.href} {...props}>
            {img}
          </Link>
        )}
      </motion.div>
    </motion.div>
  )
}
