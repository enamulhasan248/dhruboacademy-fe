'use client'

import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { TeacherProfile } from '@/lib/api/types'
import { Link } from '@/i18n/navigation'
import { Arrows } from '@/components/kit/arrows'
import { GROUND } from '@/components/kit/subject-art'
import { skyTurn, useStill } from './sky'
import { offTop, restAt } from './turn'

// The idea of a wheel you drag comes from Originkit's Spin Carousel (originkit.dev). This one hangs below the Pole
// Star instead of standing on the floor, turns the sky with it, and keeps names, links, keyboard and page scroll.

/** Cards needed to fill the ring, so few mentors repeat round the back. */
const RING = 10
const SPRING = { type: 'spring', duration: 0.7, bounce: 0.16 } as const

export function MentorOrbit({
  teachers,
  children,
}: {
  teachers: TeacherProfile[]
  children: ReactNode
}) {
  const t = useTranslations('home.wheel')
  const c = useTranslations('teachers')
  const still = useStill()
  const n = teachers.length
  const cards = Array.from({ length: Math.ceil(RING / n) }, () => teachers).flat()
  const step = 360 / cards.length
  const [now, setNow] = useState(0)
  const scene = useRef<HTMLDivElement>(null)
  const hub = useRef<HTMLUListElement>(null)
  const dragged = useRef(false)
  const target = useRef(0)
  const own = useMotionValue(0)
  // The mentors rise into place as the page scrolls in, then hold while it is pinned.
  const { scrollYProgress } = useScroll({ target: scene, offset: ['start end', 'end end'] })
  const rotation = useTransform(() =>
    still ? own.get() : own.get() + (1 - Math.min(scrollYProgress.get() / 0.9, 1)) ** 2 * 110,
  )
  useMotionValueEvent(rotation, 'change', (r) => {
    skyTurn.orbit.set(r)
    setNow(((Math.round(r / step) % n) + n) % n)
  })
  useEffect(() => () => skyTurn.orbit.set(0), [])

  const turnTo = (to: number, jump = false, velocity = 0) => {
    target.current = to
    if (still || jump) {
      own.stop()
      own.set(to)
    } else animate(own, to, { ...SPRING, velocity })
  }
  /** Degrees for a drag of `px`, so the middle card stays under the finger. */
  const degrees = (px: number) => {
    const card = hub.current!.firstElementChild!.firstElementChild as HTMLElement
    const radius = parseFloat(getComputedStyle(card).getPropertyValue('--r')) || 500
    return (-px / radius) * (180 / Math.PI)
  }
  const who = teachers[now]!

  return (
    <div ref={scene} className="orbit" role="region" aria-label={t('label')}>
      <motion.div
        className="orbit-view"
        onPointerDown={() => (dragged.current = false)}
        onPanStart={() => {
          dragged.current = true
          own.stop()
        }}
        onPan={(_, i) => own.set(own.get() + degrees(i.delta.x))}
        onPanEnd={(_, i) => {
          const v = degrees(i.velocity.x)
          turnTo(Math.round((own.get() + v * 0.2) / step) * step, false, v)
        }}
        onClickCapture={(e) => {
          if (dragged.current) e.preventDefault()
        }}
        onDragStartCapture={(e) => e.preventDefault()}
      >
        <div className="orbit-head clear">{children}</div>
        <motion.ul ref={hub} className="orbit-hub" style={{ rotate: rotation }}>
          {cards.map((x, i) => (
            <Card
              key={i}
              teacher={x}
              tint={i % n}
              angle={-i * step}
              rotation={rotation}
              copy={i >= n}
              onFocus={() => turnTo(restAt(i, -step, own.get()), true)}
            />
          ))}
        </motion.ul>
        <div className="orbit-foot">
          <p
            aria-live="polite"
            className="clear mx-auto flex flex-col items-center gap-1 text-center"
          >
            <b key={who.id} className="swap text-[28px] leading-tight font-bold sm:text-[36px]">
              {who.fullName}
            </b>
            <span className="max-w-[46ch] truncate text-[16px] text-body">
              {who.headline ?? c('courseCount', { n: who.publishedCourseCount })}
            </span>
          </p>
          <Arrows
            previous={t('previous')}
            next={t('next')}
            onStep={(dir) => turnTo((Math.round(target.current / step) + dir) * step)}
          />
        </div>
      </motion.div>
    </div>
  )
}

function Card({
  teacher,
  tint,
  angle,
  rotation,
  copy,
  onFocus,
}: {
  teacher: TeacherProfile
  tint: number
  angle: number
  rotation: MotionValue<number>
  copy: boolean
  onFocus: () => void
}) {
  const away = useTransform(rotation, (r) => offTop(angle + r))
  const scale = useTransform(away, [0, 40, 180], [1, 0.84, 0.84])
  const opacity = useTransform(away, [0, 62, 85], [1, 1, 0])
  const zIndex = useTransform(away, (a) => Math.round(180 - a))
  const visibility = useTransform(away, (a) => (a > 85 ? 'hidden' : 'visible'))
  return (
    <motion.li style={{ rotate: angle, zIndex }} aria-hidden={copy || undefined}>
      <motion.div
        className="orbit-card"
        style={{ scale, opacity, visibility: copy ? visibility : undefined }}
      >
        <Portrait teacher={teacher} tint={tint} copy={copy} onFocus={onFocus} />
      </motion.div>
    </motion.li>
  )
}

const TINTS = Object.values(GROUND)

/** A mentor's photo; until there is one, their initial on a colour. */
export function Face({
  teacher: x,
  tint,
  className,
}: {
  teacher: Pick<TeacherProfile, 'fullName' | 'avatarUrl'>
  tint: number
  className?: string
}) {
  return (
    <span
      className={`@container flex size-full items-end overflow-hidden rounded-[20px] ${className ?? ''}`}
      style={{ background: TINTS[tint % TINTS.length] }}
    >
      {x.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- API image redirect, not a static asset
        <img src={x.avatarUrl} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        <span aria-hidden className="initial">
          {[...x.fullName][0]}
        </span>
      )}
    </span>
  )
}

/** The same, as a link to their page. */
export function Portrait({
  teacher: x,
  tint,
  copy,
  onFocus,
}: {
  teacher: TeacherProfile
  tint: number
  copy?: boolean
  onFocus?: () => void
}) {
  return (
    <Link
      href={`/teachers/${x.id}`}
      aria-label={x.fullName}
      tabIndex={copy ? -1 : undefined}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onFocus?.()}
      draggable={false}
      className="block size-full rounded-[20px]"
    >
      <Face teacher={x} tint={tint} />
    </Link>
  )
}
