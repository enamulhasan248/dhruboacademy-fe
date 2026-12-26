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
import { useRef, useState, type MouseEvent } from 'react'
import { Link } from '@/i18n/navigation'
import { PauseButton } from '@/components/kit/pause-button'
import { groundOf, SubjectArt } from '@/components/kit/subject-art'
import { buttonClass } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import type { ShownSlide } from './carousel'
import { skyTurn, useStill } from './sky'
import { mod, placeOf } from './turn'

/** Five cards show; the sixth is where a card moves from one end to the other unseen. */
const FEWEST = 6
/** Where a card stands at 0, 1, 2 and 3 places from the front: x in its own widths. */
const PLACES = [-3, -2, -1, 0, 1, 2, 3]
const X = ['-120%', '-103%', '-62%', '0%', '62%', '103%', '120%']
const SCALE = [0.45, 0.58, 0.76, 1, 0.76, 0.58, 0.45]
/** Of the card's width, how far a drag goes to move one card. */
const DRAG = 0.62

/**
 * W1-01 hero carousel: a coverflow of cards, each opening the link the admin set. Moves every `interval` seconds; drag
 * or swipe, arrows, marks, arrow keys, or a click on a side card. It pauses while pointed at or focused, has a pause
 * button, and never moves by itself for people who prefer reduced motion. `preview` (W3-31) makes slides inert.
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
  // Few slides repeat, so there are always two on either side.
  const cards = n > 1 ? Array.from({ length: Math.ceil(FEWEST / n) }, () => slides).flat() : slides
  const still = useStill()
  const pos = useMotionValue(0)
  const [at, setAt] = useState(0)
  const [hold, setHold] = useState(false)
  const [paused, setPaused] = useState(false)
  const deck = useRef<HTMLDivElement>(null)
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

  if (!n) return null
  const step = () => (deck.current!.firstElementChild as HTMLElement).offsetWidth * DRAG
  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('label')}
      className="hero-slides"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setHold(true)}
      onBlur={(e) => setHold(e.currentTarget.matches(':hover'))}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(at + 1)
        if (e.key === 'ArrowLeft') go(at - 1)
      }}
    >
      <motion.div
        ref={deck}
        className={`slides ${n > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={() => (dragged.current = false)}
        onPanStart={() => {
          if (n < 2) return
          dragged.current = true
          setHold(true)
          pos.stop()
        }}
        onPan={(_, i) => n > 1 && pos.set(pos.get() - i.delta.x / step())}
        onPanEnd={(e, i) => {
          if (n < 2) return
          // A mouse is still over the slide; a finger has left it.
          if (e.pointerType !== 'mouse') setHold(false)
          const v = -i.velocity.x / step()
          const to = Math.round(pos.get() + v * 0.2)
          go(Math.max(at - 2, Math.min(at + 2, to)), v)
        }}
        onDragStartCapture={(e) => e.preventDefault()}
      >
        {cards.map((s, k) => (
          <Card
            key={k}
            slide={s}
            place={(p) => placeOf(k, p, cards.length)}
            pos={pos}
            shown={k === mod(at, cards.length)}
            label={t('slideOf', { n: (k % n) + 1, total: n, alt: s.alt })}
            onPick={(e) => {
              const away = placeOf(k, at, cards.length)
              // Only the front card opens its page; a side card comes forward first.
              if (preview || dragged.current || away) e.preventDefault()
              if (!dragged.current && away) go(at + away)
            }}
          />
        ))}
      </motion.div>
      {n > 1 && (
        <div className="flex items-center justify-center gap-3 sm:gap-5">
          <Arrow icon="back" label={t('previous')} onClick={() => go(at - 1)} />
          <div role="group" aria-label={t('choose')} className="flex">
            {slides.map((s, k) => (
              <button
                key={s.id}
                type="button"
                aria-label={t('slideOf', { n: k + 1, total: n, alt: s.alt })}
                aria-current={k === cur || undefined}
                onClick={() => go(at + placeOf(k, cur, n))}
                className="flex h-8 items-center px-1"
              >
                <span
                  className={`h-1.5 overflow-hidden rounded-full bg-ink/25 transition-[width] duration-300 ${k === cur ? 'w-10' : 'w-4'}`}
                >
                  {k === cur && (
                    <span
                      key={at}
                      className={`block size-full rounded-full bg-brand ${still ? '' : 'slide-time'}`}
                      style={{
                        animationDuration: `${interval}s`,
                        animationPlayState: hold || paused ? 'paused' : 'running',
                      }}
                      onAnimationEnd={() => !still && go(at + 1)}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
          <span aria-hidden className="text-[15px] font-semibold text-body tabular-nums">
            {cur + 1} / {n}
          </span>
          <PauseButton
            paused={paused}
            onToggle={() => setPaused(!paused)}
            pause={t('pause')}
            play={t('play')}
          />
          <Arrow icon="arrow" label={t('next')} onClick={() => go(at + 1)} />
        </div>
      )}
    </section>
  )
}

function Arrow({
  icon,
  label,
  onClick,
}: {
  icon: 'back' | 'arrow'
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink hover:bg-ink hover:text-white active:scale-[.96]"
    >
      <Icon name={icon} size={18} />
    </button>
  )
}

function Card({
  slide: s,
  place,
  pos,
  shown,
  label,
  onPick,
}: {
  slide: ShownSlide
  /** Places from the front, negative = left, when the deck stands at `pos`. */
  place: (pos: number) => number
  pos: MotionValue<number>
  shown: boolean
  label: string
  onPick: (e: MouseEvent) => void
}) {
  const t = useTranslations('home.carousel')
  const c = useTranslations('common')
  const at = useTransform(pos, place)
  const away = useTransform(at, Math.abs)
  const x = useTransform(at, PLACES, X)
  const scale = useTransform(at, PLACES, SCALE)
  const rotateY = useTransform(at, [-1, 0, 1], [18, 0, -18])
  const zIndex = useTransform(away, (v) => 100 - Math.round(v * 10))
  const opacity = useTransform(away, [2, 3], [1, 0])
  const visibility = useTransform(away, (v) => (v < 3 ? 'visible' : 'hidden'))
  const shade = useTransform(away, (v) => Math.min(1, v * 0.28))
  const details = useTransform(away, [0, 0.5], [1, 0])
  // The drawing turns as its card comes in, like everything else on the page.
  const rotate = useTransform(at, (v) => v * -50)
  const props = {
    'aria-roledescription': 'slide',
    'aria-label': label,
    'aria-hidden': !shown || undefined,
    tabIndex: shown ? 0 : -1,
    draggable: false,
    className: 'block rounded-[16px]',
  }
  const body = (
    <>
      {s.dark.startsWith('/art/') ? (
        <span className="poster aspect-video" style={{ background: groundOf(s.title) }}>
          <motion.span className="absolute inset-0" style={{ rotate }}>
            <SubjectArt
              title={s.title}
              className="absolute top-1/2 left-1/2 h-[104%] -translate-1/2"
            />
          </motion.span>
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded images via the API redirect (D-043)
        <img src={s.dark} alt="" draggable={false} className="aspect-video w-full object-cover" />
      )}
      <span className="slide-foot">
        <span className="flex min-w-0 flex-col gap-1">
          <b className="line-clamp-2 text-[17px] leading-tight sm:text-[18px]">{s.title}</b>
          {(s.tag || !!s.students) && (
            <span className="flex items-center gap-2.5 text-[13px] whitespace-nowrap text-body">
              {s.tag && <span className="truncate @max-[280px]:hidden">#{s.tag}</span>}
              {!!s.students && (
                <span className="flex items-center gap-1 font-semibold text-link">
                  <Icon name="users" size={14} />
                  {c('studentsCount', { n: s.students })}
                </span>
              )}
            </span>
          )}
        </span>
        <motion.span
          className={`${buttonClass({ variant: 'primary', size: 'sm' })} shrink-0`}
          style={{ opacity: details }}
        >
          {t('details')}
          <Icon name="arrow" size={15} className="max-sm:hidden" />
        </motion.span>
      </span>
      <motion.span
        className="pointer-events-none absolute inset-0 bg-(--night)"
        style={{ opacity: shade }}
      />
    </>
  )
  return (
    <motion.div
      className="slide-card"
      style={{ x, scale, rotateY, transformPerspective: 1500, zIndex, opacity, visibility }}
      onClickCapture={onPick}
    >
      {s.external ? (
        <a href={s.href} target="_blank" rel="noopener noreferrer" {...props}>
          {body}
        </a>
      ) : (
        <Link href={s.href} {...props}>
          {body}
        </Link>
      )}
    </motion.div>
  )
}
