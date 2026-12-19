'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import type { CourseSummary } from '@/lib/api/types'
import { subjectOf } from '@/lib/subjects'
import { PopularCard } from '@/components/kit/course-bits'
import { Icon } from '@/components/ui/icon'
import { SubjectChips, type SubjectFilter } from './subject-chips'

/**
 * Home “Popular courses” (W1-01, chosen on W3-36): a horizontal slider, 4 cards at a time on desktop (3 / 2 / 1 as
 * the space narrows: container queries, so the builder preview matches). Visitors swipe, drag with the mouse, scroll or use the
 * arrows; arrow keys work when the slider has focus. Subject chips filter it; an empty subject falls back to all.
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

  /** One page of cards at a time; instant when the visitor asked for reduced motion. */
  const step = (dir: 1 | -1) => {
    const el = track.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * el.clientWidth, behavior: reduce ? 'auto' : 'smooth' })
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
    const card = ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.clientWidth) + 20
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({
      left: Math.round(el.scrollLeft / card) * card,
      behavior: reduce ? 'auto' : 'smooth',
    })
    // Snapping back on only after the settle, or it cuts the smooth scroll short.
    setTimeout(() => el.style.removeProperty('scroll-snap-type'), reduce ? 0 : 400)
  }
  const arrow = (dir: 1 | -1) => {
    const off = dir < 0 ? edge.start : edge.end
    return (
      <button
        type="button"
        aria-label={t(dir < 0 ? 'prevCourses' : 'nextCourses')}
        disabled={off}
        onClick={() => step(dir)}
        className={`absolute top-[38%] z-10 hidden size-11 items-center justify-center rounded-full border border-glass-edge bg-glass-hover text-ink shadow-[0_8px_24px_rgb(15_23_42/0.18)] backdrop-blur-md transition-opacity duration-300 @md:flex ${dir < 0 ? '-left-3 @5xl:-left-5' : '-right-3 @5xl:-right-5'} ${off ? 'pointer-events-none opacity-0' : ''}`}
      >
        <Icon name="chev" size={18} className={dir < 0 ? 'rotate-180' : ''} />
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {chips && courses.length > 1 && (
        <SubjectChips value={f} onChange={setF} allLabel={t('allScience')} />
      )}
      <div className="@container relative">
        {arrow(-1)}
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
          className={`-mx-0.5 -my-1.5 flex select-none snap-x ${fits ? '' : 'cursor-grab active:cursor-grabbing'} snap-mandatory gap-5 overflow-x-auto overscroll-x-contain px-0.5 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
        >
          {list.map((c, i) => (
            <div
              key={`${f}-${c.id}`}
              className="flex shrink-0 basis-[86%] animate-fade-in snap-start @md:basis-[calc((100%_-_20px)/2)] @3xl:basis-[calc((100%_-_40px)/3)] @5xl:basis-[calc((100%_-_60px)/4)]"
              style={{ animationDelay: `${Math.min(i, 4) * 60}ms` }}
            >
              <PopularCard course={c} />
            </div>
          ))}
        </div>
        {arrow(1)}
      </div>
      {!match.length && <p className="text-center text-sm text-muted">{t('noSubject')}</p>}
    </div>
  )
}
