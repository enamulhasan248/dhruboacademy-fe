'use client'

import { motion, useScroll, useTransform } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { CourseSummary } from '@/lib/api/types'
import { subjectOf, SUBJECTS } from '@/lib/subjects'
import { PopularCard } from '@/components/kit/course-bits'
import { Arrows } from '@/components/kit/arrows'
import { GROUND } from '@/components/kit/subject-art'
import { useStill } from '@/features/site/sky'
import type { SubjectFilter } from './subject-chips'

/**
 * Home “Popular courses” (W1-01, chosen on W3-36): the subjects as large words over a row of courses that runs to the
 * edges of the screen. Visitors swipe, drag with the mouse, scroll or use the arrows; arrow keys work when the row has
 * focus. A subject with no course yet falls back to all.
 */
export function PopularCourses({
  courses,
  chips = true,
  label,
}: {
  courses: CourseSummary[]
  chips?: boolean
  label: string
}) {
  const t = useTranslations('home')
  const [f, setF] = useState<SubjectFilter>('all')
  const track = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const still = useStill()
  const { scrollYProgress } = useScroll({ target: row, offset: ['start end', 'start 35%'] })
  const x = useTransform(scrollYProgress, (p) => `${(1 - p) ** 2 * 38}%`)
  const [edge, setEdge] = useState({ start: true, end: true })
  const match = courses.filter((c) => f === 'all' || subjectOf(c.title) === f)
  const list = match.length ? match : courses

  const sync = () => {
    const el = track.current
    if (el)
      setEdge({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      })
  }
  useEffect(() => {
    const el = track.current
    if (!el) return
    el.scrollLeft = 0
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => ro.disconnect()
  }, [f, list.length])

  /** Most of a screen at a time, so the last card seen stays in view; instant when the visitor asked for reduced motion. */
  const step = (dir: 1 | -1) => {
    const el = track.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: reduce ? 'auto' : 'smooth' })
  }
  // Mouse drag (touch and trackpads scroll natively). Snapping is paused while dragging, then the
  // track settles on the nearest card; a drag never counts as a click on the card under it.
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const fits = edge.start && edge.end
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = track.current
    if (e.pointerType !== 'mouse' || e.button !== 0 || !el || fits) return
    drag.current = { x: e.clientX, left: el.scrollLeft, moved: false }
    dragged.current = false
  }
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = drag.current
    const el = track.current
    if (!g || !el) return
    const dx = e.clientX - g.x
    if (!g.moved && Math.abs(dx) > 5) {
      g.moved = true
      el.setPointerCapture(e.pointerId)
      el.style.scrollSnapType = 'none'
    }
    if (g.moved) el.scrollLeft = g.left - dx
  }
  const onPointerUp = () => {
    const g = drag.current
    const el = track.current
    drag.current = null
    if (!g?.moved || !el) return
    dragged.current = true
    const card = ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth) + 28
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({
      left: Math.round(el.scrollLeft / card) * card,
      behavior: reduce ? 'auto' : 'smooth',
    })
    // Snapping back on only after the settle, or it cuts the smooth scroll short.
    setTimeout(() => el.style.removeProperty('scroll-snap-type'), reduce ? 0 : 400)
  }

  return (
    <div className="flex flex-col gap-8 @3xl:gap-12">
      {chips && courses.length > 1 && <Subjects value={f} onChange={setF} />}
      {!match.length && <p className="text-center text-[16px] text-body">{t('noSubject')}</p>}
      {/* The row comes in from the right as the page scrolls to it, and runs to both edges of the screen. */}
      <motion.div ref={row} style={{ x: still ? 0 : x }} className="bleed">
        <div
          ref={track}
          role="region"
          aria-roledescription="carousel"
          aria-label={t('sliderLabel', { title: label, n: list.length })}
          tabIndex={0}
          onScroll={sync}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClickCapture={(e) => {
            if (dragged.current) {
              e.preventDefault()
              e.stopPropagation()
              dragged.current = false
            }
          }}
          onDragStart={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault()
              step(e.key === 'ArrowRight' ? 1 : -1)
            }
          }}
          className={`course-track ${fits ? '' : 'cursor-grab active:cursor-grabbing'}`}
        >
          {list.map((c, i) => (
            <div key={`${f}-${c.id}`} className="course-item" style={{ '--i': i } as CSSProperties}>
              <PopularCard course={c} />
            </div>
          ))}
        </div>
      </motion.div>
      {!fits && (
        <Arrows
          previous={t('prevCourses')}
          next={t('nextCourses')}
          onStep={step}
          atStart={edge.start}
          atEnd={edge.end}
        />
      )}
    </div>
  )
}

/** The subjects, set large as one line of text; the chosen one lights up in its colour. */
function Subjects({
  value,
  onChange,
}: {
  value: SubjectFilter
  onChange: (v: SubjectFilter) => void
}) {
  const t = useTranslations('home')
  const s = useTranslations('subjects')
  return (
    <div role="group" aria-label={t('allScience')} className="subjects">
      <button type="button" aria-pressed={value === 'all'} onClick={() => onChange('all')}>
        {t('allScience')}
      </button>
      {SUBJECTS.map(({ id }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          style={{ '--tint': GROUND[id] } as CSSProperties}
        >
          {s(id)}
        </button>
      ))}
    </div>
  )
}
