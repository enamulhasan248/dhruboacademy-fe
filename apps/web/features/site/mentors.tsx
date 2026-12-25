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
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import type { TeacherProfile } from '@/lib/api/types'
import { Link } from '@/i18n/navigation'
import { Arrows } from '@/components/kit/arrows'
import { GROUND } from '@/components/kit/subject-art'
import { skyTurn, useStill } from './sky'
import { mod, placeOf } from './turn'

// Coverflow Drag by Originkit (originkit.dev), after useLayouts (uselayouts.com, MIT), with the settings picked there.
// Added here: names, links to the mentors' pages, arrow buttons, and the sky turning with it.

/** Five cards show; the sixth is where a card moves from one end to the other unseen. */
const FEWEST = 6
/** Between neighbours, as a share of the card's width. */
const STEP = 0.46
/** Of the card's width, how far a drag goes to move one card (Drag Sensitivity 5.9). */
const DRAG = (STEP * 1.54) / 2 ** ((5.9 - 5) / 2.5)
const SNAP = { type: 'spring', bounce: 0.3, duration: 0.5 } as const
/** Under the finger, but evens out jumpy pointer samples. */
const FOLLOW = { type: 'spring', bounce: 0, visualDuration: 0.08 } as const

export function MentorCoverflow({ teachers }: { teachers: TeacherProfile[] }) {
  const t = useTranslations('home.coverflow')
  const c = useTranslations('teachers')
  const still = useStill()
  const n = teachers.length
  // Few mentors repeat, so there are always two on either side.
  const cards = Array.from({ length: Math.ceil(FEWEST / n) }, () => teachers).flat()
  const pos = useMotionValue(0)
  const [now, setNow] = useState(0)
  const deck = useRef<HTMLUListElement>(null)
  const target = useRef(0)
  const dragged = useRef(false)

  useMotionValueEvent(pos, 'change', (v) => {
    skyTurn.mentors.set(v * 14)
    setNow(mod(Math.round(v), n))
  })
  useEffect(() => () => skyTurn.mentors.set(0), [])

  const go = (to: number, how: typeof SNAP | typeof FOLLOW = SNAP) => {
    target.current = to
    if (still) pos.jump(to)
    else animate(pos, to, how)
  }
  const step = (dir: 1 | -1) => go(Math.round(target.current) + dir)
  /** Cards for a drag of `px`. */
  const cardsIn = (px: number) =>
    -px / ((deck.current!.firstElementChild as HTMLElement).offsetWidth * DRAG)
  const who = teachers[now]!

  return (
    <div
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label={t('label')}
      className="flex flex-col gap-8 rounded-[20px]"
      onKeyDown={(e) => {
        const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (!dir) return
        e.preventDefault()
        step(dir)
      }}
    >
      <motion.ul
        ref={deck}
        className="coverflow"
        onPointerDown={() => (dragged.current = false)}
        onPanStart={() => {
          dragged.current = true
          target.current = pos.get()
        }}
        onPan={(_, i) => go(target.current + cardsIn(i.delta.x), FOLLOW)}
        onPanEnd={(_, i) => go(Math.round(target.current + cardsIn(i.velocity.x) * 0.2))}
        onDragStartCapture={(e) => e.preventDefault()}
      >
        {cards.map((x, i) => (
          <Card
            key={i}
            teacher={x}
            tint={i % n}
            place={(v) => placeOf(i, v, cards.length)}
            pos={pos}
            copy={i >= n}
            onPick={(e) => {
              const away = Math.round(placeOf(i, pos.get(), cards.length))
              // Only the front card opens its page; a side card comes forward first.
              if (dragged.current || away) e.preventDefault()
              if (!dragged.current && away) go(Math.round(pos.get()) + away)
            }}
          />
        ))}
      </motion.ul>
      <p aria-live="polite" className="clear mx-auto flex flex-col items-center gap-1 text-center">
        <Link
          key={who.id}
          href={`/teachers/${who.id}`}
          className="swap text-[28px] leading-tight font-bold @3xl:text-[36px]"
        >
          {who.fullName}
        </Link>
        <span className="line-clamp-1 max-w-[46ch] text-[16px] text-body">
          {who.headline ?? c('courseCount', { n: who.publishedCourseCount })}
        </span>
      </p>
      <Arrows previous={t('previous')} next={t('next')} onStep={step} />
    </div>
  )
}

function Card({
  teacher,
  tint,
  place,
  pos,
  copy,
  onPick,
}: {
  teacher: TeacherProfile
  tint: number
  /** Places from the front, negative = left, when the deck stands at `pos`. */
  place: (pos: number) => number
  pos: MotionValue<number>
  copy: boolean
  onPick: (e: MouseEvent) => void
}) {
  const at = useTransform(pos, place)
  const away = useTransform(at, Math.abs)
  const x = useTransform(at, (v) => `${v * STEP * 100}%`)
  const y = useTransform(away, (v) => `${v * 5.3}%`)
  const scale = useTransform(away, (v) => Math.max(0, 1 - v * 0.15))
  const zIndex = useTransform(away, (v) => 100 - Math.round(v * 10))
  const opacity = useTransform(away, [2, 3], [1, 0])
  const visibility = useTransform(away, (v) => (v < 3 ? 'visible' : 'hidden'))
  const shade = useTransform(away, (v) => Math.min(1, v * 0.2))
  const ring = useTransform(away, [0, 0.5], [1, 0])
  return (
    <motion.li
      style={{ x, y, scale, zIndex, opacity, visibility }}
      aria-hidden={copy || undefined}
      onClickCapture={onPick}
    >
      <Portrait teacher={teacher} tint={tint} tabIndex={-1} />
      <motion.span className="shade" style={{ opacity: shade }} />
      <motion.span className="ring" style={{ opacity: ring }} />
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
  tabIndex,
}: {
  teacher: TeacherProfile
  tint: number
  tabIndex?: number
}) {
  return (
    <Link
      href={`/teachers/${x.id}`}
      aria-label={x.fullName}
      tabIndex={tabIndex}
      draggable={false}
      className="block size-full rounded-[20px]"
    >
      <Face teacher={x} tint={tint} />
    </Link>
  )
}
